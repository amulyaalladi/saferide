import { query } from '../db.js'
import { alertPrefs, dateKey } from '../lib/util.js'

const ATTENDANCE_DAYS = 120

// ---------- row -> API shape (matches the React client's data model) ----------
export const toUser = (u) => ({
  id: u.id,
  role: u.role,
  name: u.name,
  email: u.email,
  phone: u.phone,
  status: u.status,
  licenseNo: u.license_no ?? undefined,
  alertPrefs: u.role === 'parent' ? alertPrefs(u.alert_prefs) : undefined,
  createdAt: Number(u.created_at),
})

export const toStudent = (s) => ({
  id: s.id,
  name: s.name,
  grade: s.grade,
  rollNo: s.roll_no,
  busId: s.bus_id,
  parentId: s.parent_id,
  parentName: s.parent_name,
  parentEmail: s.parent_email,
  parentPhone: s.parent_phone,
  home: s.home_lat == null ? null : { address: s.home_address, lat: s.home_lat, lng: s.home_lng },
  photo: s.photo_url,
  createdAt: Number(s.created_at),
})

export const toTracking = (t) => ({
  lat: t.lat,
  lng: t.lng,
  active: Boolean(t.active),
  mode: t.trip_mode,
  speedKmh: t.speed_kmh,
  progress: t.progress,
  accuracy: t.accuracy_m ?? undefined,
  startedAt: t.started_at == null ? null : Number(t.started_at),
  updatedAt: Number(t.updated_at),
})

const toNotification = (n) => ({
  id: n.id,
  userId: n.user_id,
  type: n.type,
  title: n.title,
  message: n.message,
  meta: typeof n.meta === 'string' ? JSON.parse(n.meta) : (n.meta ?? {}),
  createdAt: Number(n.created_at),
  read: Boolean(n.is_read),
})

const inList = (ids) => (ids.length ? ids : ['__none__'])

async function loadBuses(busIds) {
  const where = busIds ? 'WHERE id IN (?)' : ''
  const params = busIds ? [inList(busIds)] : []
  const buses = await query(`SELECT * FROM buses ${where} ORDER BY created_at, number`, params)
  if (!buses.length) return []
  const ids = buses.map((b) => b.id)
  const stops = await query('SELECT * FROM bus_stops WHERE bus_id IN (?) ORDER BY sort_order', [ids])
  const images = await query('SELECT * FROM bus_images WHERE bus_id IN (?) ORDER BY created_at, id', [ids])
  return buses.map((b) => ({
    id: b.id,
    number: b.number,
    model: b.model,
    capacity: b.capacity,
    routeName: b.route_name,
    color: b.color,
    driverId: b.driver_id,
    insuranceExpiry: b.insurance_expiry ?? '',
    fitnessExpiry: b.fitness_expiry ?? '',
    images: images.filter((i) => i.bus_id === b.id).map((i) => i.url),
    stops: stops.filter((s) => s.bus_id === b.id).map((s) => ({ id: s.id, name: s.name, lat: s.lat, lng: s.lng })),
  }))
}

/**
 * Everything the signed-in user is allowed to see, in the same shape the client used before.
 * admin  – everything
 * driver – their bus, its students and those students' parents
 * parent – their children, their children's buses and drivers
 */
export async function buildState(user) {
  const [schoolRow] = await query('SELECT name, lat, lng FROM school WHERE id = 1')
  const school = schoolRow ?? { name: 'School', lat: 17.44, lng: 78.4 }

  let students
  let busIds = null // null = all
  let userRows

  if (user.role === 'admin') {
    students = await query('SELECT * FROM students ORDER BY created_at, name')
    userRows = await query('SELECT * FROM users ORDER BY created_at, name')
  } else if (user.role === 'driver') {
    const buses = await query('SELECT id FROM buses WHERE driver_id = ?', [user.id])
    busIds = buses.map((b) => b.id)
    students = await query('SELECT * FROM students WHERE bus_id IN (?) ORDER BY created_at, name', [inList(busIds)])
    const parentIds = [...new Set(students.map((s) => s.parent_id).filter(Boolean))]
    userRows = await query('SELECT * FROM users WHERE id = ? OR id IN (?)', [user.id, inList(parentIds)])
  } else {
    students = await query('SELECT * FROM students WHERE parent_id = ? ORDER BY created_at, name', [user.id])
    busIds = [...new Set(students.map((s) => s.bus_id).filter(Boolean))]
    userRows = await query('SELECT u.* FROM users u WHERE u.id = ? OR u.id IN (SELECT driver_id FROM buses WHERE id IN (?))', [user.id, inList(busIds)])
  }

  const buses = await loadBuses(busIds)
  const studentIds = students.map((s) => s.id)

  const since = new Date()
  since.setDate(since.getDate() - ATTENDANCE_DAYS)
  const attRows = await query('SELECT * FROM attendance WHERE att_date >= ? AND student_id IN (?)', [dateKey(since), inList(studentIds)])
  const attendance = {}
  for (const a of attRows) {
    ;(attendance[a.att_date] ??= {})[a.student_id] = {
      status: a.status,
      boardedAt: a.boarded_at == null ? null : Number(a.boarded_at),
      droppedAt: a.dropped_at == null ? null : Number(a.dropped_at),
      markedAt: a.marked_at == null ? undefined : Number(a.marked_at),
    }
  }

  const notifRows =
    user.role === 'admin'
      ? await query('SELECT * FROM notifications ORDER BY created_at DESC LIMIT 300')
      : await query('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 100', [user.id])

  const trackRows = await query(`SELECT * FROM tracking ${busIds ? 'WHERE bus_id IN (?)' : ''}`, busIds ? [inList(busIds)] : [])
  const tracking = Object.fromEntries(trackRows.map((t) => [t.bus_id, toTracking(t)]))

  return {
    db: {
      version: 1,
      school,
      users: userRows.map(toUser),
      buses,
      students: students.map(toStudent),
      attendance,
      notifications: notifRows.map(toNotification),
      flags: {},
    },
    tracking,
  }
}
