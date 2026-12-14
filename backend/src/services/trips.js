import { pool, query, run, tx } from '../db.js'
import { broadcastChanged, broadcastTracking } from '../realtime.js'
import { alertPrefs, dateKey, fmtTime, formatDistance, haversine } from '../lib/util.js'
import { busAudience } from './access.js'
import { notify, notifyAdmins } from './notify.js'
import { toTracking } from './state.js'

/** Auto-drop triggers when the bus is this close to a student's home. */
export const DROP_RADIUS_M = 120

async function pushTracking(busId) {
  const [row] = await query('SELECT * FROM tracking WHERE bus_id = ?', [busId])
  if (row) broadcastTracking(busId, toTracking(row), await busAudience(busId))
}

export async function startTrip(bus, { mode, autoDrop }) {
  const now = Date.now()
  const [school] = await query('SELECT name, lat, lng FROM school WHERE id = 1')
  await tx(async (c) => {
    await run(
      c,
      `INSERT INTO tracking (bus_id, lat, lng, active, trip_mode, speed_kmh, progress, accuracy_m, auto_drop, started_at, updated_at)
       VALUES (?, ?, ?, 1, ?, NULL, 0, NULL, ?, ?, ?)
       ON DUPLICATE KEY UPDATE lat = VALUES(lat), lng = VALUES(lng), active = 1, trip_mode = VALUES(trip_mode), speed_kmh = NULL,
         progress = 0, accuracy_m = NULL, auto_drop = VALUES(auto_drop), started_at = VALUES(started_at), updated_at = VALUES(updated_at)`,
      [bus.id, school.lat, school.lng, mode, autoDrop ? 1 : 0, now, now],
    )
    const parents = await run(
      c,
      `SELECT DISTINCT u.id, u.alert_prefs FROM students s JOIN users u ON u.id = s.parent_id
       WHERE s.bus_id = ? AND u.status = 'approved'`,
      [bus.id],
    )
    for (const p of parents) {
      if (alertPrefs(p.alert_prefs).tripStarted) await notify(c, p.id, 'info', 'Trip started', `Bus ${bus.number} has left ${school.name}.`)
    }
    await notifyAdmins(c, 'info', 'Trip started', `Bus ${bus.number} started its trip (${mode === 'gps' ? 'live GPS' : 'simulation'}).`)
  })
  broadcastChanged()
  await pushTracking(bus.id)
}

export async function stopTrip(bus, reason = 'stopped') {
  const res = await query('UPDATE tracking SET active = 0, updated_at = ? WHERE bus_id = ? AND active = 1', [Date.now(), bus.id])
  if (!res.affectedRows) return
  await notifyAdmins(pool, 'info', `Trip ${reason}`, `Bus ${bus.number} trip ${reason}.`)
  broadcastChanged()
  await pushTracking(bus.id)
}

/**
 * Store a new bus position, then check every on-board student:
 *  - distance alerts at each threshold the parent chose (once per student/day/threshold)
 *  - optional auto-drop when the bus reaches the home
 */
export async function recordPosition(bus, pos) {
  const now = Date.now()
  const res = await query(
    'UPDATE tracking SET lat = ?, lng = ?, speed_kmh = ?, progress = ?, accuracy_m = ?, updated_at = ? WHERE bus_id = ? AND active = 1',
    [pos.lat, pos.lng, pos.speedKmh, pos.progress, pos.accuracy, now, bus.id],
  )
  if (!res.affectedRows) return { active: false }

  const [trk] = await query('SELECT auto_drop FROM tracking WHERE bus_id = ?', [bus.id])
  const today = dateKey()
  const riders = await query(
    `SELECT s.id, s.name, s.parent_id, s.home_lat, s.home_lng, u.alert_prefs, a.dropped_at
     FROM students s
     JOIN attendance a ON a.student_id = s.id AND a.att_date = ? AND a.status = 'present' AND a.dropped_at IS NULL
     LEFT JOIN users u ON u.id = s.parent_id
     WHERE s.bus_id = ? AND s.home_lat IS NOT NULL`,
    [today, bus.id],
  )

  let changed = false
  if (riders.length) {
    const flags = await query('SELECT student_id, threshold_m FROM alert_flags WHERE att_date = ? AND student_id IN (?)', [today, riders.map((r) => r.id)])
    const sent = new Set(flags.map((f) => `${f.student_id}:${f.threshold_m}`))

    await tx(async (c) => {
      for (const r of riders) {
        const dist = haversine(pos, { lat: r.home_lat, lng: r.home_lng })
        const fresh = alertPrefs(r.alert_prefs).distances.filter((m) => dist <= m && !sent.has(`${r.id}:${m}`))
        if (fresh.length) {
          // INSERT IGNORE makes this safe if two position updates race.
          let inserted = 0
          for (const m of fresh) {
            const out = await run(c, 'INSERT IGNORE INTO alert_flags (student_id, att_date, threshold_m, created_at) VALUES (?, ?, ?, ?)', [r.id, today, m, now])
            inserted += out.affectedRows
          }
          if (inserted) {
            const threshold = Math.min(...fresh)
            await notify(c, r.parent_id, 'near', `Bus is within ${formatDistance(threshold)}`, `Bus ${bus.number} is ${formatDistance(dist)} from home. Please get ready to receive ${r.name}.`, { studentId: r.id, threshold })
            changed = true
          }
        }
        if (trk?.auto_drop && dist <= DROP_RADIUS_M) {
          const out = await run(c, 'UPDATE attendance SET dropped_at = ? WHERE student_id = ? AND att_date = ? AND dropped_at IS NULL', [now, r.id, today])
          if (out.affectedRows) {
            await notify(c, r.parent_id, 'dropped', 'Dropped safely', `${r.name} was dropped at home at ${fmtTime(now)}.`, { studentId: r.id })
            changed = true
          }
        }
      }
    })
  }

  if (changed) broadcastChanged()
  await pushTracking(bus.id)
  return { active: true }
}
