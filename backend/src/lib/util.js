import crypto from 'node:crypto'
import { config } from '../config.js'

export class HttpError extends Error {
  constructor(status, message, code) {
    super(message)
    this.status = status
    this.code = code
  }
}

export const uid = (prefix) => `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`

const dateFmt = new Intl.DateTimeFormat('en-CA', { timeZone: config.timezone, year: 'numeric', month: '2-digit', day: '2-digit' })
const timeFmt = new Intl.DateTimeFormat('en-IN', { timeZone: config.timezone, hour: '2-digit', minute: '2-digit' })

/** YYYY-MM-DD in the school's timezone. */
export const dateKey = (d = new Date()) => dateFmt.format(d)
export const fmtTime = (ms) => timeFmt.format(new Date(ms))

// ---------- input validation ----------
export const str = (v, max = 200) => (v == null ? '' : String(v).trim().slice(0, max))

export function requiredStr(v, field, max = 200) {
  const s = str(v, max)
  if (!s) throw new HttpError(400, `${field} is required`)
  return s
}

export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v ?? '').trim())

export function email(v, { required = false } = {}) {
  const e = str(v, 190).toLowerCase()
  if (!e && !required) return ''
  if (!isEmail(e)) throw new HttpError(400, 'Invalid email address')
  return e
}

export function coord(lat, lng) {
  const la = Number(lat)
  const ln = Number(lng)
  if (!Number.isFinite(la) || !Number.isFinite(ln) || Math.abs(la) > 90 || Math.abs(ln) > 180) {
    throw new HttpError(400, 'Invalid latitude/longitude')
  }
  return { lat: la, lng: ln }
}

export function optionalDate(v) {
  if (v == null || v === '') return null
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new HttpError(400, 'Dates must be YYYY-MM-DD')
  return v
}

export function color(v) {
  return /^#[0-9a-fA-F]{6}$/.test(v ?? '') ? v : '#0ea5e9'
}

export function password(v) {
  const p = String(v ?? '')
  if (p.length < 6) throw new HttpError(400, 'Password must be at least 6 characters')
  if (p.length > 100) throw new HttpError(400, 'Password is too long')
  return p
}

// ---------- geo ----------
export function haversine(a, b) {
  const R = 6371000
  const toRad = (d) => (d * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export const formatDistance = (m) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1).replace(/\.0$/, '')} km`)

// ---------- alert preferences ----------
export const ALERT_DISTANCES = [2000, 1500, 1000]
const DEFAULT_PREFS = { distances: [1000], tripStarted: true }

export function alertPrefs(raw) {
  const p = typeof raw === 'string' ? JSON.parse(raw) : raw
  return {
    distances: (p?.distances ?? DEFAULT_PREFS.distances).filter((m) => ALERT_DISTANCES.includes(m)),
    tripStarted: p?.tripStarted ?? DEFAULT_PREFS.tripStarted,
  }
}
