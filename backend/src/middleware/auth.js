import jwt from 'jsonwebtoken'
import { config } from '../config.js'
import { query } from '../db.js'
import { HttpError } from '../lib/util.js'

export const signToken = (user) => jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, { expiresIn: config.jwtExpiresIn })

/** Verify a JWT and load the user. The account must still exist and be approved. */
export async function userFromToken(token) {
  if (!token) throw new HttpError(401, 'Not signed in')
  let payload
  try {
    payload = jwt.verify(token, config.jwtSecret)
  } catch {
    throw new HttpError(401, 'Session expired. Please sign in again.')
  }
  const [user] = await query('SELECT id, role, name, email, phone, status, license_no, alert_prefs, created_at FROM users WHERE id = ?', [payload.sub])
  if (!user) throw new HttpError(401, 'Account no longer exists')
  if (user.status !== 'approved') throw new HttpError(403, 'Your access has been revoked', 'ACCESS_REVOKED')
  return user
}

export async function requireAuth(req, _res, next) {
  try {
    const header = req.get('authorization') ?? ''
    const token = header.startsWith('Bearer ') ? header.slice(7) : null
    req.user = await userFromToken(token)
    next()
  } catch (err) {
    next(err)
  }
}

export const requireRole =
  (...roles) =>
  (req, _res, next) =>
    roles.includes(req.user.role) ? next() : next(new HttpError(403, 'You do not have permission for this action'))
