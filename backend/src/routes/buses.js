import { Router } from 'express'
import { query, run, tx } from '../db.js'
import { broadcastChanged } from '../realtime.js'
import { HttpError, color, coord, dateKey, fmtTime, optionalDate, requiredStr, str, uid } from '../lib/util.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { assertBusAccess, getBus } from '../services/access.js'
import { notify } from '../services/notify.js'
import { deleteUpload, saveDataUrl } from '../services/uploads.js'
import { recordPosition, startTrip, stopTrip } from '../services/trips.js'

const router = Router()
router.use(requireAuth)

const MAX_IMAGES = 12
const MAX_STOPS = 60

function busNumber(v) {
  return requiredStr(v, 'Bus number', 40).toUpperCase()
}

async function assertNumberFree(number, exceptId = null) {
  const [dup] = await query('SELECT id FROM buses WHERE number = ? AND id <> ?', [number, exceptId ?? ''])
  if (dup) throw new HttpError(409, `Bus ${number} already exists`)
}

// ---------- admin: create / delete / assign driver ----------
router.post('/', requireRole('admin'), async (req, res) => {
  const number = busNumber(req.body.number)
  await assertNumberFree(number)
  const bus = {
    id: uid('b'),
    number,
    model: str(req.body.model, 120),
    capacity: Math.max(0, Math.min(200, Number(req.body.capacity) || 0)),
    routeName: str(req.body.routeName, 150),
    color: color(req.body.color),
  }
  await query('INSERT INTO buses (id, number, model, capacity, route_name, color, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [
    bus.id,
    bus.number,
    bus.model,
    bus.capacity,
    bus.routeName,
    bus.color,
    Date.now(),
  ])
  broadcastChanged()
  res.status(201).json({ ok: true, bus: { ...bus, driverId: null, images: [], stops: [] } })
})

router.delete('/:id', requireRole('admin'), async (req, res) => {
  await getBus(req.params.id)
  const images = await query('SELECT url FROM bus_images WHERE bus_id = ?', [req.params.id])
  await query('DELETE FROM buses WHERE id = ?', [req.params.id])
  await Promise.all(images.map((i) => deleteUpload(i.url)))
  broadcastChanged()
  res.json({ ok: true })
})

router.put('/:id/driver', requireRole('admin'), async (req, res) => {
  const bus = await getBus(req.params.id)
  const driverId = req.body.driverId ? String(req.body.driverId) : null
  await tx(async (c) => {
    if (driverId) {
      const [d] = await run(c, "SELECT id FROM users WHERE id = ? AND role = 'driver'", [driverId])
      if (!d) throw new HttpError(404, 'Driver not found')
      await run(c, 'UPDATE buses SET driver_id = NULL WHERE driver_id = ?', [driverId]) // one bus per driver
    }
    await run(c, 'UPDATE buses SET driver_id = ? WHERE id = ?', [driverId, bus.id])
    if (driverId) await notify(c, driverId, 'info', 'Bus assigned', `You are now assigned to bus ${bus.number}.`)
  })
  broadcastChanged()
  res.json({ ok: true })
})

// ---------- admin or the bus's driver ----------
router.patch('/:id', requireRole('admin', 'driver'), async (req, res) => {
  const bus = await assertBusAccess(req.user, req.params.id)
  const b = req.body
  const number = b.number !== undefined ? busNumber(b.number) : bus.number
  if (number !== bus.number) await assertNumberFree(number, bus.id)
  await query('UPDATE buses SET number = ?, model = ?, capacity = ?, route_name = ?, color = ?, insurance_expiry = ?, fitness_expiry = ? WHERE id = ?', [
    number,
    b.model !== undefined ? str(b.model, 120) : bus.model,
    b.capacity !== undefined ? Math.max(0, Math.min(200, Number(b.capacity) || 0)) : bus.capacity,
    b.routeName !== undefined ? str(b.routeName, 150) : bus.route_name,
    b.color !== undefined ? color(b.color) : bus.color,
    b.insuranceExpiry !== undefined ? optionalDate(b.insuranceExpiry) : bus.insurance_expiry,
    b.fitnessExpiry !== undefined ? optionalDate(b.fitnessExpiry) : bus.fitness_expiry,
    bus.id,
  ])
  broadcastChanged()
  res.json({ ok: true })
})

// Replace the whole ordered stop list.
router.put('/:id/stops', requireRole('admin', 'driver'), async (req, res) => {
  const bus = await assertBusAccess(req.user, req.params.id)
  if (!Array.isArray(req.body.stops) || req.body.stops.length > MAX_STOPS) throw new HttpError(400, `stops must be an array of at most ${MAX_STOPS}`)
  const stops = req.body.stops.map((s, i) => ({
    id: /^[\w-]{1,40}$/.test(s.id ?? '') ? s.id : uid('st'),
    name: str(s.name, 150) || `Stop ${i + 1}`,
    ...coord(s.lat, s.lng),
  }))
  await tx(async (c) => {
    await run(c, 'DELETE FROM bus_stops WHERE bus_id = ?', [bus.id])
    if (stops.length) {
      await run(c, 'INSERT INTO bus_stops (id, bus_id, sort_order, name, lat, lng) VALUES ?', [stops.map((s, i) => [s.id, bus.id, i, s.name, s.lat, s.lng])])
    }
  })
  broadcastChanged()
  res.json({ ok: true })
})

router.post('/:id/images', requireRole('admin', 'driver'), async (req, res) => {
  const bus = await assertBusAccess(req.user, req.params.id)
  const images = Array.isArray(req.body.images) ? req.body.images : []
  if (!images.length) throw new HttpError(400, 'No images sent')
  const [{ n }] = await query('SELECT COUNT(*) AS n FROM bus_images WHERE bus_id = ?', [bus.id])
  if (n + images.length > MAX_IMAGES) throw new HttpError(400, `A bus can have at most ${MAX_IMAGES} photos`)
  const urls = []
  for (const img of images) urls.push(await saveDataUrl(img, 'bus'))
  const now = Date.now()
  await query('INSERT INTO bus_images (id, bus_id, url, created_at) VALUES ?', [urls.map((url, i) => [uid('img'), bus.id, url, now + i])])
  broadcastChanged()
  res.status(201).json({ ok: true, urls })
})

// Delete by position in the gallery (matches the client's list order).
router.delete('/:id/images/:index', requireRole('admin', 'driver'), async (req, res) => {
  const bus = await assertBusAccess(req.user, req.params.id)
  const images = await query('SELECT id, url FROM bus_images WHERE bus_id = ? ORDER BY created_at, id', [bus.id])
  const img = images[Number(req.params.index)]
  if (!img) throw new HttpError(404, 'Image not found')
  await query('DELETE FROM bus_images WHERE id = ?', [img.id])
  await deleteUpload(img.url)
  broadcastChanged()
  res.json({ ok: true })
})

// ---------- attendance helpers for a whole bus ----------
router.post('/:id/attendance/board-all', requireRole('admin', 'driver'), async (req, res) => {
  const bus = await assertBusAccess(req.user, req.params.id)
  const today = dateKey()
  const now = Date.now()
  await tx(async (c) => {
    const pending = await run(
      c,
      `SELECT s.id, s.name, s.parent_id FROM students s
       LEFT JOIN attendance a ON a.student_id = s.id AND a.att_date = ?
       WHERE s.bus_id = ? AND a.student_id IS NULL`,
      [today, bus.id],
    )
    for (const s of pending) {
      await run(c, "INSERT INTO attendance (student_id, att_date, status, boarded_at) VALUES (?, ?, 'present', ?)", [s.id, today, now])
      await notify(c, s.parent_id, 'boarded', 'Boarded the bus', `${s.name} boarded the bus at ${fmtTime(now)}.`, { studentId: s.id })
    }
  })
  broadcastChanged()
  res.json({ ok: true })
})

// Clear today's attendance and alert history for this bus (handy for demos / re-runs).
router.delete('/:id/attendance/today', requireRole('admin', 'driver'), async (req, res) => {
  const bus = await assertBusAccess(req.user, req.params.id)
  const today = dateKey()
  await tx(async (c) => {
    await run(c, 'DELETE a FROM attendance a JOIN students s ON s.id = a.student_id WHERE s.bus_id = ? AND a.att_date = ?', [bus.id, today])
    await run(c, 'DELETE f FROM alert_flags f JOIN students s ON s.id = f.student_id WHERE s.bus_id = ? AND f.att_date = ?', [bus.id, today])
  })
  broadcastChanged()
  res.json({ ok: true })
})

// ---------- trips (driver's device reports positions; server raises alerts) ----------
router.post('/:id/trip/start', requireRole('admin', 'driver'), async (req, res) => {
  const bus = await assertBusAccess(req.user, req.params.id)
  const mode = req.body.mode === 'gps' ? 'gps' : 'simulate'
  if (mode === 'simulate') {
    const [{ n }] = await query('SELECT COUNT(*) AS n FROM bus_stops WHERE bus_id = ?', [bus.id])
    if (!n) throw new HttpError(400, 'Add at least one stop to the route first.')
  }
  await startTrip(bus, { mode, autoDrop: req.body.autoDrop !== false })
  res.json({ ok: true })
})

router.post('/:id/trip/position', requireRole('admin', 'driver'), async (req, res) => {
  const bus = await assertBusAccess(req.user, req.params.id)
  const num = (v, min, max) => (v == null || !Number.isFinite(Number(v)) ? null : Math.min(max, Math.max(min, Number(v))))
  const pos = {
    ...coord(req.body.lat, req.body.lng),
    speedKmh: num(req.body.speedKmh, 0, 200),
    progress: num(req.body.progress, 0, 1),
    accuracy: num(req.body.accuracy, 0, 100000),
  }
  res.json(await recordPosition(bus, pos))
})

router.post('/:id/trip/stop', requireRole('admin', 'driver'), async (req, res) => {
  const bus = await assertBusAccess(req.user, req.params.id)
  await stopTrip(bus, req.body.reason === 'completed' ? 'completed' : 'stopped')
  res.json({ ok: true })
})

export default router
