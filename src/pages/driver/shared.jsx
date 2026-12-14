import { useApp } from '../../store/AppContext'
import { Empty } from '../../components/ui'

export function useMyBus() {
  const { db, currentUser } = useApp()
  const bus = db.buses.find((b) => b.driverId === currentUser.id) ?? null
  const students = bus ? db.students.filter((s) => s.busId === bus.id) : []
  return { bus, students }
}

export function NoBus() {
  return <Empty icon="🚌" title="No bus assigned to you" text="Ask the school admin to assign you a bus from the admin dashboard." />
}
