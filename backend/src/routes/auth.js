import { Router } from 'express'
import bcrypt from 'bcryptjs'
import rateLimit from 'express-rate-limit'
import { pool, query } from '../db.js'
import { broadcastChanged } from '../realtime.js'
import { HttpError, email, password, requiredStr, str, uid } from '../lib/util.js'
import { notifyAdmins } from '../services/notify.js'
import { toUser } from '../services/state.js'
import { requireAuth, signToken } from '../middleware/auth.js'

const router = Router()
const DUMMY_HASH = bcrypt.hashSync('timing-safe-dummy', 10)

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Too many attempts. Try again in a few minutes.' } })

router.post('/login', authLimiter, async (req, res) => {
  const e = str(req.body.email, 190).toLowerCase()
  const [user] = await query('SELECT * FROM users WHERE email = ?', [e])
  // Compare even when the user is missing so response time doesn't reveal which emails exist.
  const ok = await bcrypt.compare(String(req.body.password ?? ''), user?.password_hash ?? DUMMY_HASH)
  if (!user || !ok) throw new HttpError(401, 'Invalid email or password.')
  if (user.status === 'pending') throw new HttpError(403, 'Your account is waiting for admin approval.')
  if (user.status === 'revoked') throw new HttpError(403, 'Your access has been revoked. Please contact the school admin.')
  res.json({ token: signToken(user), user: toUser(user) })
})

router.post('/register', authLimiter, async (req, res) => {
  const name = requiredStr(req.body.name, 'Name', 120)
  const e = email(req.body.email, { required: true })
  const hash = await bcrypt.hash(password(req.body.password), 10)
  const [exists] = await query('SELECT id FROM users WHERE email = ?', [e])
  if (exists) throw new HttpError(409, 'An account with this email already exists.')
  await query("INSERT INTO users (id, role, name, email, phone, password_hash, status, created_at) VALUES (?, 'parent', ?, ?, ?, ?, 'pending', ?)", [
    uid('u'),
    name,
    e,
    str(req.body.phone, 40),
    hash,
    Date.now(),
  ])
  await notifyAdmins(pool, 'info', 'New parent registration', `${name} (${e}) is waiting for approval.`)
  broadcastChanged()
  res.status(201).json({ ok: true })
})

router.get('/me', requireAuth, (req, res) => res.json({ user: toUser(req.user) }))

export default router
