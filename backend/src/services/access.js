import { query } from '../db.js'
import { HttpError } from '../lib/util.js'

export async function getBus(busId) {
  const [bus] = await query('SELECT * FROM buses WHERE id = ?', [busId])
  if (!bus) throw new HttpError(404, 'Bus not found')
  return bus
}

/** Admins can manage any bus; drivers only the bus assigned to them. */
export async function assertBusAccess(user, busId) {
  const bus = await getBus(busId)
  if (user.role === 'admin') return bus
  if (user.role === 'driver' && bus.driver_id === user.id) return bus
  throw new HttpError(403, 'This bus is not assigned to you')
}

export async function driverBusId(user) {
  const [bus] = await query('SELECT id FROM buses WHERE driver_id = ?', [user.id])
  return bus?.id ?? null
}

export async function getStudent(studentId) {
  const [s] = await query('SELECT * FROM students WHERE id = ?', [studentId])
  if (!s) throw new HttpError(404, 'Student not found')
  return s
}

/** Admins: any student. Drivers: students on their bus. */
export async function assertStudentAccess(user, studentId) {
  const s = await getStudent(studentId)
  if (user.role === 'admin') return s
  if (user.role === 'driver' && s.bus_id && s.bus_id === (await driverBusId(user))) return s
  throw new HttpError(403, 'This student is not on your bus')
}

/** User ids (driver + linked parents) who may see a bus's live position. */
export async function busAudience(busId) {
  const rows = await query(
    `SELECT driver_id AS id FROM buses WHERE id = ? AND driver_id IS NOT NULL
     UNION SELECT DISTINCT parent_id FROM students WHERE bus_id = ? AND parent_id IS NOT NULL`,
    [busId, busId],
  )
  return rows.map((r) => r.id)
}
