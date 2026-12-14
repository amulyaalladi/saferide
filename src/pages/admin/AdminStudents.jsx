import { useApp } from '../../store/AppContext'
import StudentTable from '../../components/StudentTable'
import { Card, PageHeader } from '../../components/ui'

export default function AdminStudents() {
  const { db, updateStudent } = useApp()
  const parents = db.users.filter((u) => u.role === 'parent' && u.status === 'approved')

  const selectClass = 'w-full min-w-[11rem] rounded-lg border-0 px-2 py-1.5 text-xs ring-1 ring-inset ring-slate-300'

  return (
    <>
      <PageHeader title="All students" subtitle={`${db.students.length} students across ${db.buses.length} buses`} />
      <Card>
        <StudentTable
          students={db.students}
          renderExtra={(s) => (
            <div className="space-y-2">
              <select className={selectClass} value={s.busId ?? ''} onChange={(e) => updateStudent(s.id, { busId: e.target.value || null })} aria-label="Bus">
                <option value="">🚌 No bus</option>
                {db.buses.map((b) => (
                  <option key={b.id} value={b.id}>
                    🚌 {b.number}
                  </option>
                ))}
              </select>
              <select className={selectClass} value={s.parentId ?? ''} onChange={(e) => updateStudent(s.id, { parentId: e.target.value || null })} aria-label="Parent account">
                <option value="">👪 No parent account</option>
                {parents.map((p) => (
                  <option key={p.id} value={p.id}>
                    👪 {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        />
      </Card>
    </>
  )
}
