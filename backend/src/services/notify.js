import { run } from '../db.js'
import { uid } from '../lib/util.js'

/** Insert a notification. `conn` may be the pool or a transaction connection. */
export async function notify(conn, userId, type, title, message, meta = null) {
  if (!userId) return
  await run(conn, 'INSERT INTO notifications (id, user_id, type, title, message, meta, created_at, is_read) VALUES (?, ?, ?, ?, ?, ?, ?, 0)', [
    uid('n'),
    userId,
    type,
    title.slice(0, 150),
    message.slice(0, 500),
    meta ? JSON.stringify(meta) : null,
    Date.now(),
  ])
}

export async function notifyAdmins(conn, type, title, message) {
  const admins = await run(conn, "SELECT id FROM users WHERE role = 'admin'")
  for (const a of admins) await notify(conn, a.id, type, title, message)
}
