// Server-Sent Events hub. Each signed-in browser tab keeps one /api/events stream open.
//  - "changed":  data changed somewhere; the client re-fetches its (role-filtered) state.
//  - "tracking": a bus moved; only sent to users allowed to see that bus.

const clients = new Map() // userId -> Set<res>

export function addClient(user, res) {
  if (!clients.has(user.id)) clients.set(user.id, new Set())
  const set = clients.get(user.id)
  const entry = { res, role: user.role }
  set.add(entry)
  return () => {
    set.delete(entry)
    if (!set.size) clients.delete(user.id)
  }
}

function send(entry, event, data) {
  entry.res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
}

/** Ask every connected client to refresh. The payload carries no data, so nothing leaks across roles. */
export function broadcastChanged() {
  for (const set of clients.values()) for (const entry of set) send(entry, 'changed', { at: Date.now() })
}

/** Send a bus position to admins plus the given user ids (driver + parents of riders). */
export function broadcastTracking(busId, tracking, userIds) {
  const allowed = new Set(userIds)
  for (const [userId, set] of clients) {
    for (const entry of set) {
      if (entry.role === 'admin' || allowed.has(userId)) send(entry, 'tracking', { busId, tracking })
    }
  }
}

/** Kick a user's open streams (e.g. after their access was revoked). */
export function disconnectUser(userId) {
  const set = clients.get(userId)
  if (!set) return
  for (const entry of set) {
    send(entry, 'signed-out', {})
    entry.res.end()
  }
  clients.delete(userId)
}

// Keep proxies from closing idle streams.
setInterval(() => {
  for (const set of clients.values()) for (const entry of set) entry.res.write(': ping\n\n')
}, 25000).unref()
