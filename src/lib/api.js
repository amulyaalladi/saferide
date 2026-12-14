// Thin fetch wrapper for the SafeRide API.
// In development Vite proxies /api and /uploads to the backend (see vite.config.js).
// In production, serve the built app and the API from the same origin (or reverse-proxy
// /api and /uploads), so image URLs like /uploads/x.jpg resolve. VITE_API_URL can point
// API calls elsewhere, but uploaded images still need /uploads on the app's origin.
const BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message)
    this.status = status
    this.code = code
  }
}

export async function apiFetch(method, path, body, token) {
  let res
  try {
    res = await fetch(`${BASE}/api${path}`, {
      method,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new Error('Cannot reach the server. Is the backend running?')
  }
  const data = await res.json().catch(() => ({}))
  // 502/503/504 with no JSON body means the Vite proxy couldn't reach the backend.
  if ([502, 503, 504].includes(res.status) && !data.error) {
    throw new ApiError('Cannot reach the API server. Start it with "npm run dev" in the backend folder.', res.status)
  }
  if (!res.ok) throw new ApiError(data.error || `Request failed (${res.status})`, res.status, data.code)
  return data
}

export const eventsUrl = (token) => `${BASE}/api/events?token=${encodeURIComponent(token)}`
