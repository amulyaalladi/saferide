import { useState } from 'react'
import { isLive, useApp, useNow } from '../../store/AppContext'
import UserForm from '../../components/UserForm'
import { Avatar, Badge, Button, Card, Empty, Modal, PageHeader } from '../../components/ui'

export default function AdminDrivers() {
  const { db, tracking, assignDriver, deleteUser, toast } = useApp()
  const now = useNow(5000)
  const [adding, setAdding] = useState(false)
  const [deleting, setDeleting] = useState(null)
  const drivers = db.users.filter((u) => u.role === 'driver')

  const changeBus = (driver, busId) => {
    const current = db.buses.find((b) => b.driverId === driver.id)
    // assignDriver also clears the driver's previous bus.
    if (busId) assignDriver(busId, driver.id)
    else if (current) assignDriver(current.id, null)
    toast(busId ? `${driver.name} assigned to ${db.buses.find((b) => b.id === busId)?.number}.` : `${driver.name} unassigned.`, 'success')
  }

  return (
    <>
      <PageHeader title="Drivers" subtitle="Create driver logins and assign each driver to a bus." actions={<Button onClick={() => setAdding(true)}>+ Add driver</Button>} />
      <Card bodyClassName="p-0">
        {drivers.length === 0 ? (
          <div className="p-5">
            <Empty icon="🧑‍✈️" title="No drivers yet" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Driver</th>
                  <th className="px-5 py-3">Licence</th>
                  <th className="px-5 py-3">Bus</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {drivers.map((d) => {
                  const bus = db.buses.find((b) => b.driverId === d.id)
                  const live = bus && isLive(tracking[bus.id], now)
                  return (
                    <tr key={d.id}>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={d.name} />
                          <div>
                            <p className="font-medium">{d.name}</p>
                            <p className="text-xs text-slate-500">
                              {d.email} · {d.phone}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-slate-600">{d.licenseNo || '—'}</td>
                      <td className="px-5 py-3">
                        <select className="rounded-lg border-0 px-2 py-1.5 text-sm ring-1 ring-inset ring-slate-300" value={bus?.id ?? ''} onChange={(e) => changeBus(d, e.target.value)}>
                          <option value="">— None —</option>
                          {db.buses.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.number}
                              {b.driverId && b.driverId !== d.id ? ' (taken)' : ''}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-5 py-3">{live ? <Badge color="green" dot>On trip</Badge> : <Badge>Idle</Badge>}</td>
                      <td className="px-5 py-3 text-right">
                        <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => setDeleting(d)}>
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
      </Card>

      {adding && <UserForm open onClose={() => setAdding(false)} role="driver" />}
      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete driver?"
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
          <b>{deleting?.name}</b> will lose access and their bus will have no driver.
        </p>
      </Modal>
    </>
  )
}
