import { useState } from 'react'
import { useApp } from '../../store/AppContext'
import UserForm from '../../components/UserForm'
import { Avatar, Badge, Button, Card, Empty, Modal, PageHeader, Segmented } from '../../components/ui'
import { fmtDateTime } from '../../lib/utils'

const STATUS_BADGE = { pending: 'amber', approved: 'green', revoked: 'red' }

export default function AdminParents() {
  const { db, setUserStatus, deleteUser, updateStudent, toast } = useApp()
  const parents = db.users.filter((u) => u.role === 'parent')
  const pendingCount = parents.filter((p) => p.status === 'pending').length
  const [filter, setFilter] = useState(pendingCount ? 'pending' : 'all')
  const [adding, setAdding] = useState(false)
  const [deleting, setDeleting] = useState(null)

  const list = filter === 'all' ? parents : parents.filter((p) => p.status === filter)

  const act = async (p, status, msg) => {
    if ((await setUserStatus(p.id, status)).ok) toast(msg, status === 'revoked' ? 'info' : 'success')
  }

  return (
    <>
      <PageHeader
        title="Parents & access"
        subtitle="Only approved parents can sign in and track a bus."
        actions={<Button onClick={() => setAdding(true)}>+ Add parent</Button>}
      />
      <div className="mb-4 overflow-x-auto">
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'pending', label: `Pending (${pendingCount})` },
            { value: 'approved', label: 'Approved' },
            { value: 'revoked', label: 'Revoked' },
            { value: 'all', label: 'All' },
          ]}
        />
      </div>

      {list.length === 0 ? (
        <Empty icon="👪" title="No parents in this list" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {list.map((p) => {
            const kids = db.students.filter((s) => s.parentId === p.id)
            const suggested = db.students.filter((s) => !s.parentId && s.parentEmail === p.email)
            const linkable = db.students.filter((s) => !s.parentId)
            return (
              <Card key={p.id}>
                <div className="flex items-start gap-4">
                  <Avatar name={p.name} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold">{p.name}</p>
                      <Badge color={STATUS_BADGE[p.status]} className="capitalize">
                        {p.status}
                      </Badge>
                    </div>
                    <p className="truncate text-sm text-slate-500">
                      {p.email} · {p.phone || 'no phone'}
                    </p>
                    <p className="text-xs text-slate-400">Joined {fmtDateTime(p.createdAt)}</p>
                  </div>
                </div>

                <div className="mt-4">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Children</p>
                  <div className="flex flex-wrap gap-2">
                    {kids.map((k) => (
                      <span key={k.id} className="inline-flex items-center gap-1 rounded-full bg-accent-50 py-1 pl-3 pr-1 text-sm text-accent-700">
                        {k.name}
                        <button className="rounded-full px-1.5 hover:bg-accent-100" onClick={() => updateStudent(k.id, { parentId: null })} aria-label={`Unlink ${k.name}`}>
                          ✕
                        </button>
                      </span>
                    ))}
                    {kids.length === 0 && <span className="text-sm text-slate-500">None linked</span>}
                    {p.status === 'pending' && suggested.length > 0 && (
                      <span className="text-xs text-emerald-700">Will link on approval: {suggested.map((s) => s.name).join(', ')}</span>
                    )}
                  </div>
                  {p.status === 'approved' && linkable.length > 0 && (
                    <select
                      className="mt-3 w-full rounded-lg border-0 px-3 py-2 text-sm ring-1 ring-inset ring-slate-300"
                      value=""
                      onChange={(e) => e.target.value && updateStudent(e.target.value, { parentId: p.id })}
                    >
                      <option value="">+ Link a student…</option>
                      {linkable.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.grade}){s.parentEmail === p.email ? ' – email match' : ''}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                  {p.status === 'pending' && (
                    <>
                      <Button size="sm" variant="success" onClick={() => act(p, 'approved', `${p.name} can now sign in.`)}>
                        ✓ Approve access
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => act(p, 'revoked', `${p.name}'s request was rejected.`)}>
                        Reject
                      </Button>
                    </>
                  )}
                  {p.status === 'approved' && (
                    <Button size="sm" variant="secondary" onClick={() => act(p, 'revoked', `Access revoked for ${p.name}.`)}>
                      Revoke access
                    </Button>
                  )}
                  {p.status === 'revoked' && (
                    <Button size="sm" variant="success" onClick={() => act(p, 'approved', `Access restored for ${p.name}.`)}>
                      Restore access
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" className="ml-auto text-rose-600" onClick={() => setDeleting(p)}>
                    Delete
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {adding && <UserForm open onClose={() => setAdding(false)} role="parent" />}

      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete parent account?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                deleteUser(deleting.id)
                setDeleting(null)
              }}
            >
              Delete
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          <b>{deleting?.name}</b> will lose access and their children will be unlinked. This cannot be undone.
        </p>
      </Modal>
    </>
  )
}
