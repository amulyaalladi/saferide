const EARTH_RADIUS_M = 6371000
const toRad = (deg) => (deg * Math.PI) / 180

/** Great-circle distance between two {lat, lng} points, in meters. */
export function haversine(a, b) {
  if (!a || !b) return Infinity
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h))
}

export function pathLength(points) {
  let total = 0
  for (let i = 0; i < points.length - 1; i++) total += haversine(points[i], points[i + 1])
  return total
}

/** Point located `distance` meters along a polyline. */
export function pointAlong(points, distance) {
  if (!points.length) return null
  let remaining = Math.max(0, distance)
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]
    const b = points[i + 1]
    const seg = haversine(a, b)
    if (remaining <= seg) {
      const t = seg === 0 ? 0 : remaining / seg
      return { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t }
    }
    remaining -= seg
  }
  const last = points[points.length - 1]
  return { lat: last.lat, lng: last.lng }
}

/**
 * Project a point onto a polyline.
 * Returns { along: meters from the start of the path, offset: meters from the path }.
 */
export function projectOnPath(points, p) {
  let best = { along: 0, offset: Infinity }
  let acc = 0
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]
    const b = points[i + 1]
    const seg = haversine(a, b)
    // Local flat projection in meters; accurate enough for city-scale segments.
    const kx = 111320 * Math.cos(toRad(a.lat))
    const ky = 110540
    const bx = (b.lng - a.lng) * kx
    const by = (b.lat - a.lat) * ky
    const px = (p.lng - a.lng) * kx
    const py = (p.lat - a.lat) * ky
    const len2 = bx * bx + by * by
    const t = len2 ? Math.min(1, Math.max(0, (px * bx + py * by) / len2)) : 0
    const offset = Math.hypot(px - t * bx, py - t * by)
    if (offset < best.offset) best = { along: acc + t * seg, offset }
    acc += seg
  }
  return best
}

export function formatDistance(meters) {
  if (!Number.isFinite(meters)) return '—'
  return meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1).replace(/\.0$/, '')} km`
}

/** Rough ETA in minutes from straight-line distance and speed. */
export function etaMinutes(meters, speedKmh = 25) {
  if (!Number.isFinite(meters) || speedKmh <= 0) return null
  return Math.max(1, Math.round(meters / ((speedKmh * 1000) / 60)))
}

export function isValidCoord(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
}
