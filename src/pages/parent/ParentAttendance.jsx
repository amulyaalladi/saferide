import { useMemo } from 'react'
import { useApp } from '../../store/AppContext'
import AttendanceCalendar from '../../components/AttendanceCalendar'
import { Card, PageHeader } from '../../components/ui'
import { ChildPicker, NoChildren, useMyChildren } from './shared'

export default function ParentAttendance() {
  const { db } = useApp()
  const { children, selected: child, select } = useMyChildren()

  const records = useMemo(() => {
    if (!child) return {}
    const out = {}
    for (const [day, entries] of Object.entries(db.attendance)) {
      if (entries[child.id]) out[day] = entries[child.id]
    }
    return out
  }, [db.attendance, child])

  if (!child)
    return (
      <>
        <PageHeader title="Attendance" />
        <NoChildren />
      </>
    )

  return (
    <>
      <PageHeader title="Attendance calendar" subtitle="Bus attendance is marked by the driver when your child boards." />
      <ChildPicker items={children} selected={child} onSelect={select} />
      <Card title={child.name} subtitle={`Grade ${child.grade} · Roll ${child.rollNo || '—'}`}>
        <AttendanceCalendar key={child.id} records={records} />
      </Card>
    </>
  )
}
