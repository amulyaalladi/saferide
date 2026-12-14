import { Router } from 'express'
import { pool, query, run, tx } from '../db.js'
import { broadcastChanged } from '../realtime.js'
import { HttpError, coord, dateKey, email, fmtTime, requiredStr, str, uid } from '../lib/util.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { assertStudentAccess, driverBusId, getStudent } from '../services/access.js'
import { notify } from '../services/notify.js'
import { deleteUpload, resolvePhoto } from '../services/uploads.js'

const router = Router()
router.use(requireAuth)

const MAX_IMPORT = 500

/** Validate the editable student fields coming from the client. */
function studentFields(body) {
  const home = body.home ? { address: str(body.home.address, 255), ...coord(body.home.lat, body.home.lng) } : null
  if (!home) throw new HttpError(400, 'Home / drop location is required')
  return {
    name: requiredStr(body.name, 'Student name', 120),
    grade: str(body.grade, 20),
    roll_no: str(body.rollNo, 40),
    parent_name: str(body.parentName, 120),
    parent_email: email(body.parentEmail),
    parent_phone: str(body.parentPhone, 40),
    home_address: home.address,
    home_lat: home.lat,
    home_lng: home.lng,
  }
}

/** Approved parent account with this email, if any. */
async function parentIdFor(c, parentEmail) {
  if (!parentEmail) return null
  const [p] = await run(c, "SELECT id FROM users WHERE role = 'parent' AND status = 'approved' AND email = ?", [parentEmail])
  return p?.id ?? null
}

/** Drivers can only use their own bus; admins may pick any bus (or none). */
async function resolveBusId(user, requested) {
  if (user.role === 'driver') {
    const own = await driverBusId(user)
    if (!own) throw new HttpError(403, 'No bus is assigned to you')
    return own
  }
  if (!requested) return null
  const [bus] = await query('SELECT id FROM buses WHERE id = ?', [String(requested)])
  if (!bus) throw new HttpError(404, 'Bus not found')
  return bus.id
}

const INSERT_SQL = `INSERT INTO students
  (id, name, grade, roll_no, bus_id, parent_id, parent_name, parent_email, parent_phone, home_address, home_lat, home_lng, photo_url, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`

const insertParams = (id, f, busId, parentId, photo, createdAt) => [
  id,
  f.name,
  f.grade,
  f.roll_no,
  busId,
  parentId,
  f.parent_name,
  f.parent_email,
  f.parent_phone,
  f.home_address,
  f.home_lat,
  f.home_lng,
  photo,
  createdAt,
]

router.post('/', requireRole('admin', 'driver'), async (req, res) => {
  const f = studentFields(req.body)
  const busId = await resolveBusId(req.user, req.body.busId)
  const photo = await resolvePhoto(req.body.photo, null)
  const id = uid('stu')
  await tx(async (c) => run(c, INSERT_SQL, insertParams(id, f, busId, await parentIdFor(c, f.parent_email), photo, Date.now())))
  broadcastChanged()
  res.status(201).json({ ok: true, id })
})

router.post('/import', requireRole('admin', 'driver'), async (req, res) => {
  const rows = Array.isArray(req.body.rows) ? req.body.rows : []
  if (!rows.length || rows.length > MAX_IMPORT) throw new HttpError(400, `Send between 1 and ${MAX_IMPORT} rows`)
  const parsed = rows.map((r, i) => {
    try {
      return studentFields(r)
    } catch (e) {
      throw new HttpError(400, `Row ${i + 1}: ${e.message}`)
    }
  })
  const busId = await resolveBusId(req.user, req.body.busId ?? rows[0]?.busId)
  const now = Date.now()
  await tx(async (c) => {
    for (const [i, f] of parsed.entries()) await run(c, INSERT_SQL, insertParams(uid('stu'), f, busId, await parentIdFor(c, f.parent_email), null, now + i))
  })
  broadcastChanged()
  res.status(201).json({ ok: true, count: parsed.length })
})

/**
 * Edit a student.
 * - Driver/admin may edit profile fields.
 * - Only admins may move a student to another bus or link a parent account directly.
 */
router.patch('/:id', requireRole('admin', 'driver'), async (req, res) => {
  const s = await assertStudentAccess(req.user, req.params.id)
  const b = req.body
  const set = {}

  if (b.name !== undefined) {
    const f = studentFields({ ...b, home: b.home ?? { address: s.home_address, lat: s.home_lat, lng: s.home_lng } })
    Object.assign(set, f)
  }
  if (b.photo !== undefined) set.photo_url = await resolvePhoto(b.photo, s.photo_url)

  if (b.busId !== undefined || b.parentId !== undefined) {
    if (req.user.role !== 'admin') throw new HttpError(403, 'Only the admin can change bus or parent links')
    if (b.busId !== undefined) set.bus_id = await resolveBusId(req.user, b.busId)
    if (b.parentId !== undefined) {
      if (b.parentId) {
        const [p] = await query("SELECT id FROM users WHERE id = ? AND role = 'parent'", [String(b.parentId)])
        if (!p) throw new HttpError(404, 'Parent not found')
      }
      set.parent_id = b.parentId || null
    }
  }
  if (!Object.keys(set).length) throw new HttpError(400, 'Nothing to update')

  await tx(async (c) => {
    // A different parent email unlinks the old account and tries to link a matching one.
    if (set.parent_email !== undefined && set.parent_email !== s.parent_email && set.parent_id === undefined) {
      set.parent_id = await parentIdFor(c, set.parent_email)
    } else if (set.parent_email !== undefined && !s.parent_id && set.parent_id === undefined) {
      set.parent_id = await parentIdFor(c, set.parent_email)
    }
    const cols = Object.keys(set)
    await run(c, `UPDATE students SET ${cols.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, [...cols.map((k) => set[k]), s.id])
  })
  if (set.photo_url !== undefined && set.photo_url !== s.photo_url) await deleteUpload(s.photo_url)
  broadcastChanged()
  res.json({ ok: true })
})

router.delete('/:id', requireRole('admin', 'driver'), async (req, res) => {
  const s = await assertStudentAccess(req.user, req.params.id)
  await query('DELETE FROM students WHERE id = ?', [s.id])
  await deleteUpload(s.photo_url)
  broadcastChanged()
  res.json({ ok: true })
})

// Parent updates the drop location for their own child.
router.put('/:id/home', requireRole('parent'), async (req, res) => {
  const s = await getStudent(req.params.id)
  if (s.parent_id !== req.user.id) throw new HttpError(403, 'Not your child')
  const { lat, lng } = coord(req.body.lat, req.body.lng)
  await query('UPDATE students SET home_address = ?, home_lat = ?, home_lng = ? WHERE id = ?', [str(req.body.address, 255), lat, lng, s.id])
  const [bus] = await query('SELECT driver_id FROM buses WHERE id = ?', [s.bus_id ?? ''])
  if (bus?.driver_id) await notify(pool, bus.driver_id, 'info', 'Home location updated', `${s.name}'s parent updated the drop location.`)
  broadcastChanged()
  res.json({ ok: true })
})

/**
 * Mark today's attendance for one student.
 * status: 'present' (boarded) | 'absent' | 'dropped' | null (undo)
 */
router.post('/:id/attendance', requireRole('admin', 'driver'), async (req, res) => {
  const s = await assertStudentAccess(req.user, req.params.id)
  const status = req.body.status ?? null
  if (![null, 'present', 'absent', 'dropped'].includes(status)) throw new HttpError(400, 'Invalid status')
  const today = dateKey()
  const now = Date.now()

  await tx(async (c) => {
    const [rec] = await run(c, 'SELECT * FROM attendance WHERE student_id = ? AND att_date = ? FOR UPDATE', [s.id, today])
    const upsert = (st, boarded, dropped, marked) =>
      run(
        c,
        `INSERT INTO attendance (student_id, att_date, status, boarded_at, dropped_at, marked_at) VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE status = VALUES(status), boarded_at = VALUES(boarded_at), dropped_at = VALUES(dropped_at), marked_at = VALUES(marked_at)`,
        [s.id, today, st, boarded, dropped, marked],
      )

    if (status === 'present') {
      await upsert('present', now, null, null)
      await notify(c, s.parent_id, 'boarded', 'Boarded the bus', `${s.name} boarded the bus at ${fmtTime(now)}.`, { studentId: s.id })
    } else if (status === 'absent') {
      await upsert('absent', null, null, now)
      await notify(c, s.parent_id, 'absent', 'Marked absent', `${s.name} was marked absent on the bus today.`, { studentId: s.id })
    } else if (status === 'dropped') {
      await upsert('present', rec?.boarded_at ?? now, now, null)
      await notify(c, s.parent_id, 'dropped', 'Dropped safely', `${s.name} was dropped at home at ${fmtTime(now)}.`, { studentId: s.id })
    } else {
      await run(c, 'DELETE FROM attendance WHERE student_id = ? AND att_date = ?', [s.id, today])
    }
  })
  broadcastChanged()
  res.json({ ok: true })
})

export default router
