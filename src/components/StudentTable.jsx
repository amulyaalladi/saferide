import { useState } from 'react'
import { useApp } from '../store/AppContext'
import StudentForm from './StudentForm'
import { Avatar, Badge, Button, Empty, Modal } from './ui'

/**
 * Student list with search, edit and delete. Shared by the driver and admin dashboards.
 * `renderExtra(student)` lets the admin add inline bus/parent selectors.
 */
export default function StudentTable({ students, busId, busLocked, renderExtra }) {
  const { db, removeStudent, toast } = useApp()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(null) // student | 'new' | null
  const [deleting, setDeleting] = useState(null)

  const q = query.trim().toLowerCase()
  const list = q ? students.filter((s) => [s.name, s.grade, s.rollNo, s.parentName, s.parentEmail].some((v) => v?.toLowerCase().includes(q))) : students

  const confirmDelete = () => {
    removeStudent(deleting.id)
    toast(`${deleting.name} removed.`, 'info')
    setDeleting(null)
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <input
          type="search"
          placeholder="Search students, class or parent…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full max-w-xs rounded-lg border-0 px-3 py-2 text-sm shadow-sm ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-accent-600"
        />
        <Button onClick={() => setEditing('new')}>+ Add student</Button>
      </div>

      {list.length === 0 ? (
        <Empty icon="🎒" title={q ? 'No matches' : 'No students yet'} text={q ? 'Try another search.' : 'Add students one by one or import a CSV file.'} />
      ) : (
        <div className="overflow-x-auto rounded-xl ring-1 ring-slate-200">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Parent</th>
                <th className="px-4 py-3">Home</th>
                {renderExtra && <th className="px-4 py-3">Assignment</th>}
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {list.map((s) => {
                const parent = db.users.find((u) => u.id === s.parentId)
                return (
                  <tr key={s.id} className="align-top">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={s.name} src={s.photo} />
                        <div>
                          <p className="font-medium">{s.name}</p>
                          <p className="text-xs text-slate-500">
                            Class {s.grade || '—'} · Roll {s.rollNo || '—'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p>{s.parentName || '—'}</p>
                      <p className="text-xs text-slate-500">{s.parentEmail || 'No email'}</p>
                      <div className="mt-1">{parent ? <Badge color="green">App linked</Badge> : <Badge color="amber">Not linked</Badge>}</div>
                    </td>
                    <td className="max-w-[14rem] px-4 py-3 text-xs text-slate-500">
                      {s.home ? (
                        <>
                          <p className="text-sm text-slate-700">{s.home.address || 'Pinned on map'}</p>
                          {s.home.lat.toFixed(4)}, {s.home.lng.toFixed(4)}
                        </>
                      ) : (
                        <Badge color="red">No location</Badge>
                      )}
                    </td>
                    {renderExtra && <td className="px-4 py-3">{renderExtra(s)}</td>}
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <Button size="sm" variant="secondary" onClick={() => setEditing(s)}>
                        Edit
                      </Button>{' '}
                      <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => setDeleting(s)}>
                        Delete
                      </Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <StudentForm
          key={editing === 'new' ? 'new' : editing.id}
          open
          onClose={() => setEditing(null)}
          student={editing === 'new' ? null : editing}
          busId={busId}
          busLocked={busLocked}
        />
      )}

      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Remove student?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={confirmDelete}>
              Remove
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          <b>{deleting?.name}</b> will be removed from the bus. Their parent will no longer see them on the dashboard. Past attendance records are kept.
        </p>
      </Modal>
    </>
  )
}
