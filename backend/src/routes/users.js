import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { query, run, tx } from '../db.js'
import { broadcastChanged, disconnectUser } from '../realtime.js'
import { HttpError, email, password, requiredStr, str, uid } from '../lib/util.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { notify } from '../services/notify.js'
import { toUser } from '../services/state.js'

const router = Router()
router.use(requireAuth, requireRole('admin'))

/** Link unclaimed students whose parent_email matches this parent. */
const linkStudentsByEmail = (c, parent) =>
  run(c, 'UPDATE students SET parent_id = ? WHERE parent_id IS NULL AND parent_email = ?', [parent.id, parent.email])

// Create a driver or an already-approved parent.
router.post('/', async (req, res) => {
  const role = req.body.role
  if (!['driver', 'parent'].includes(role)) throw new HttpError(400, 'role must be driver or parent')
  const user = {
    id: uid('u'),
    role,
    name: requiredStr(req.body.name, 'Name', 120),
    email: email(req.body.email, { required: true }),
    phone: str(req.body.phone, 40),
    license_no: role === 'driver' ? str(req.body.licenseNo, 60) || null : null,
    status: 'approved',
    created_at: Date.now(),
  }
  const hash = await bcrypt.hash(password(req.body.password), 10)
  const [exists] = await query('SELECT id FROM users WHERE email = ?', [user.email])
  if (exists) throw new HttpError(409, 'Email already in use.')

  await tx(async (c) => {
    await run(c, 'INSERT INTO users (id, role, name, email, phone, password_hash, status, license_no, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [
      user.id,
      user.role,
      user.name,
      user.email,
      user.phone,
      hash,
      user.status,
      user.license_no,
      user.created_at,
    ])
    if (role === 'driver' && req.body.busId) {
      const out = await run(c, 'UPDATE buses SET driver_id = ? WHERE id = ?', [user.id, String(req.body.busId)])
      if (!out.affectedRows) throw new HttpError(404, 'Bus not found')
    }
    if (role === 'parent') await linkStudentsByEmail(c, user)
  })
  broadcastChanged()
  res.status(201).json({ ok: true, user: toUser(user) })
})

router.patch('/:id/status', async (req, res) => {
  const status = req.body.status
  if (!['approved', 'revoked', 'pending'].includes(status)) throw new HttpError(400, 'Invalid status')
  const [u] = await query('SELECT * FROM users WHERE id = ?', [req.params.id])
  if (!u) throw new HttpError(404, 'User not found')
  if (u.id === req.user.id) throw new HttpError(400, 'You cannot change your own access')

  await tx(async (c) => {
    await run(c, 'UPDATE users SET status = ? WHERE id = ?', [status, u.id])
    if (status === 'approved' && u.role === 'parent') {
      await linkStudentsByEmail(c, u)
      if (u.status !== 'approved') await notify(c, u.id, 'info', 'Access granted', "Your account is approved. You can now track your child's bus.")
    }
  })
  if (status !== 'approved') disconnectUser(u.id)
  broadcastChanged()
  res.json({ ok: true })
})

router.delete('/:id', async (req, res) => {
  if (req.params.id === req.user.id) throw new HttpError(400, 'You cannot delete your own account')
  const out = await query("DELETE FROM users WHERE id = ? AND role <> 'admin'", [req.params.id])
  if (!out.affectedRows) throw new HttpError(404, 'User not found')
  disconnectUser(req.params.id)
  broadcastChanged()
  res.json({ ok: true })
})

export default router
