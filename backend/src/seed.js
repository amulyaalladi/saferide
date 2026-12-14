import bcrypt from 'bcryptjs'
import { run } from './db.js'
import { dateKey } from './lib/util.js'

// Demo data – same as the original front-end demo so the UI looks identical.
const SCHOOL = { name: 'Greenwood International School', lat: 17.4483, lng: 78.3915 }

const USERS = [
  { id: 'u_admin', role: 'admin', name: 'School Admin', email: 'admin@saferide.com', password: 'admin123', phone: '+91 90000 00001', status: 'approved' },
  { id: 'u_drv1', role: 'driver', name: 'Ravi Kumar', email: 'ravi@saferide.com', password: 'driver123', phone: '+91 90000 00011', status: 'approved', license: 'TS09 2019 0012345' },
  { id: 'u_drv2', role: 'driver', name: 'Suresh Reddy', email: 'suresh@saferide.com', password: 'driver123', phone: '+91 90000 00012', status: 'approved', license: 'TS09 2017 0067890' },
  { id: 'u_par1', role: 'parent', name: 'Priya Sharma', email: 'priya@parent.com', password: 'parent123', phone: '+91 98480 11111', status: 'approved' },
  { id: 'u_par2', role: 'parent', name: 'Anil Verma', email: 'anil@parent.com', password: 'parent123', phone: '+91 98480 22222', status: 'approved' },
  { id: 'u_par3', role: 'parent', name: 'Meena Iyer', email: 'meena@parent.com', password: 'parent123', phone: '+91 98480 44444', status: 'pending' },
]

const BUSES = [
  {
    id: 'b_1', number: 'TS 09 EA 1234', model: 'Tata Starbus 40', capacity: 40, routeName: 'Route A – East Loop', color: '#f59e0b', driverId: 'u_drv1',
    stops: [
      { id: 'st_a1', name: 'Lake View Colony', lat: 17.44, lng: 78.398 },
      { id: 'st_a2', name: 'Park Avenue', lat: 17.432, lng: 78.406 },
      { id: 'st_a3', name: 'Sunrise Apartments', lat: 17.425, lng: 78.415 },
      { id: 'st_a4', name: 'Rose Garden', lat: 17.418, lng: 78.425 },
      { id: 'st_a5', name: 'Hill Top Enclave', lat: 17.412, lng: 78.435 },
    ],
  },
  {
    id: 'b_2', number: 'TS 09 EB 5678', model: 'Ashok Leyland Lynx 32', capacity: 32, routeName: 'Route B – West Loop', color: '#6366f1', driverId: 'u_drv2',
    stops: [
      { id: 'st_b1', name: 'Silver Oaks', lat: 17.455, lng: 78.382 },
      { id: 'st_b2', name: 'Green Meadows', lat: 17.462, lng: 78.372 },
      { id: 'st_b3', name: 'Palm Residency', lat: 17.47, lng: 78.363 },
      { id: 'st_b4', name: 'Lotus Towers', lat: 17.478, lng: 78.355 },
    ],
  },
]

const near = (stop, dLat = 0.0004, dLng = 0.0003) => ({ address: `Near ${stop.name}`, lat: +(stop.lat + dLat).toFixed(6), lng: +(stop.lng + dLng).toFixed(6) })
const [A, B] = [BUSES[0].stops, BUSES[1].stops]

const STUDENTS = [
  { id: 'stu_1', name: 'Aarav Sharma', grade: '4-B', rollNo: '4B12', busId: 'b_1', parentId: 'u_par1', parentName: 'Priya Sharma', parentEmail: 'priya@parent.com', parentPhone: '+91 98480 11111', home: near(A[2]) },
  { id: 'stu_2', name: 'Diya Sharma', grade: '2-A', rollNo: '2A07', busId: 'b_1', parentId: 'u_par1', parentName: 'Priya Sharma', parentEmail: 'priya@parent.com', parentPhone: '+91 98480 11111', home: near(A[2]) },
  { id: 'stu_3', name: 'Kabir Verma', grade: '6-C', rollNo: '6C21', busId: 'b_1', parentId: 'u_par2', parentName: 'Anil Verma', parentEmail: 'anil@parent.com', parentPhone: '+91 98480 22222', home: near(A[4], -0.0003, 0.0004) },
  { id: 'stu_4', name: 'Ishita Rao', grade: '3-A', rollNo: '3A03', busId: 'b_1', parentId: null, parentName: 'Kiran Rao', parentEmail: 'kiran.rao@mail.com', parentPhone: '+91 98480 33333', home: near(A[0]) },
  { id: 'stu_5', name: 'Ananya Iyer', grade: '5-B', rollNo: '5B15', busId: 'b_2', parentId: null, parentName: 'Meena Iyer', parentEmail: 'meena@parent.com', parentPhone: '+91 98480 44444', home: near(B[1]) },
  { id: 'stu_6', name: 'Rohan Das', grade: '7-A', rollNo: '7A09', busId: 'b_2', parentId: null, parentName: 'Sunita Das', parentEmail: 'sunita.das@mail.com', parentPhone: '+91 98480 55555', home: near(B[3], 0.0003, -0.0004) },
]

function rng(seed) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

function attendanceRows() {
  const rand = rng(42)
  const rows = []
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  for (let back = 1; back <= 60; back++) {
    const d = new Date(today)
    d.setDate(d.getDate() - back)
    if (d.getDay() === 0 || d.getDay() === 6) continue
    const key = dateKey(d)
    for (const s of STUDENTS) {
      if (rand() > 0.1) {
        const boarded = new Date(d)
        boarded.setHours(15, 30 + Math.floor(rand() * 5))
        const dropped = new Date(d)
        dropped.setHours(15, 45 + Math.floor(rand() * 14))
        rows.push([s.id, key, 'present', +boarded, +dropped, null])
      } else {
        rows.push([s.id, key, 'absent', null, null, +d + 15.5 * 3600 * 1000])
      }
    }
  }
  return rows
}

export const TABLES = ['tracking', 'notifications', 'alert_flags', 'attendance', 'students', 'bus_images', 'bus_stops', 'buses', 'users', 'school']

/** Wipe all data and insert the demo dataset. `c` must be a single connection (inside a transaction). */
export async function seed(c) {
  await run(c, 'SET FOREIGN_KEY_CHECKS = 0')
  for (const t of TABLES) await run(c, `DELETE FROM ${t}`)
  await run(c, 'SET FOREIGN_KEY_CHECKS = 1')

  const now = Date.now()
  await run(c, 'INSERT INTO school (id, name, lat, lng) VALUES (1, ?, ?, ?)', [SCHOOL.name, SCHOOL.lat, SCHOOL.lng])

  const hashes = {}
  for (const pw of new Set(USERS.map((u) => u.password))) hashes[pw] = await bcrypt.hash(pw, 10)
  await run(c, 'INSERT INTO users (id, role, name, email, phone, password_hash, status, license_no, created_at) VALUES ?', [
    USERS.map((u) => [u.id, u.role, u.name, u.email, u.phone, hashes[u.password], u.status, u.license ?? null, now]),
  ])

  await run(c, 'INSERT INTO buses (id, number, model, capacity, route_name, color, driver_id, created_at) VALUES ?', [
    BUSES.map((b, i) => [b.id, b.number, b.model, b.capacity, b.routeName, b.color, b.driverId, now + i]),
  ])
  await run(c, 'INSERT INTO bus_stops (id, bus_id, sort_order, name, lat, lng) VALUES ?', [BUSES.flatMap((b) => b.stops.map((s, i) => [s.id, b.id, i, s.name, s.lat, s.lng]))])

  await run(
    c,
    'INSERT INTO students (id, name, grade, roll_no, bus_id, parent_id, parent_name, parent_email, parent_phone, home_address, home_lat, home_lng, created_at) VALUES ?',
    [STUDENTS.map((s, i) => [s.id, s.name, s.grade, s.rollNo, s.busId, s.parentId, s.parentName, s.parentEmail, s.parentPhone, s.home.address, s.home.lat, s.home.lng, now + i])],
  )

  await run(c, 'INSERT INTO attendance (student_id, att_date, status, boarded_at, dropped_at, marked_at) VALUES ?', [attendanceRows()])

  await run(c, 'INSERT INTO notifications (id, user_id, type, title, message, created_at, is_read) VALUES ?', [
    [
      ['n_seed1', 'u_admin', 'info', 'New parent registration', 'Meena Iyer (meena@parent.com) is waiting for approval.', now - 3600 * 1000, 0],
      ['n_seed2', 'u_par1', 'info', 'Welcome to SafeRide', 'Turn on browser alerts to get notified when the bus is near home and when your child is dropped.', now - 2 * 3600 * 1000, 0],
    ],
  ])
}
