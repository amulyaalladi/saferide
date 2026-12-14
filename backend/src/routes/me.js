import { Router } from 'express'
import { query } from '../db.js'
import { addClient } from '../realtime.js'
import { ALERT_DISTANCES, HttpError } from '../lib/util.js'
import { requireAuth, requireRole, userFromToken } from '../middleware/auth.js'
import { buildState } from '../services/state.js'

const router = Router()

/** Snapshot of everything the user may see. */
router.get('/state', requireAuth, async (req, res) => {
  res.json(await buildState(req.user))
})

/**
 * Server-Sent Events stream. EventSource cannot send headers, so the JWT comes in the query string.
 * Keep HTTPS on in production so the token isn't exposed on the wire.
 */
router.get('/events', async (req, res) => {
  const user = await userFromToken(String(req.query.token ?? ''))
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' })
  res.flushHeaders()
  res.write('retry: 3000\n\n')
  const remove = addClient(user, res)
  res.on('close', remove) // fires when the client disconnects
})

router.post('/notifications/read', requireAuth, async (req, res) => {
  const ids = Array.isArray(req.body.ids) ? req.body.ids.map(String).slice(0, 500) : null
  if (ids?.length) await query('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND id IN (?)', [req.user.id, ids])
  else await query('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [req.user.id])
  res.json({ ok: true })
})

router.put('/me/alert-prefs', requireAuth, requireRole('parent'), async (req, res) => {
  const distances = Array.isArray(req.body.distances) ? [...new Set(req.body.distances.map(Number))] : null
  if (!distances || distances.some((m) => !ALERT_DISTANCES.includes(m))) throw new HttpError(400, `distances must be a subset of ${ALERT_DISTANCES.join(', ')}`)
  const prefs = { distances, tripStarted: Boolean(req.body.tripStarted) }
  await query('UPDATE users SET alert_prefs = ? WHERE id = ?', [JSON.stringify(prefs), req.user.id])
  res.json({ ok: true, alertPrefs: prefs })
})

export default router
