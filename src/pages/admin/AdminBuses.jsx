import { useState } from 'react'
import { isLive, useApp, useNow } from '../../store/AppContext'
import BusEditor from '../../components/BusEditor'
import { Badge, Button, Empty, Input, Modal, PageHeader } from '../../components/ui'

export default function AdminBuses() {
  const { db, tracking, addBus, deleteBus, toast } = useApp()
  const now = useNow(5000)
  const [managingId, setManagingId] = useState(null)
  const [adding, setAdding] = useState(false)
  const [deleting, setDeleting] = useState(null)
  const [form, setForm] = useState({ number: '', model: '', capacity: '', routeName: '', color: '#0ea5e9' })
  const managing = db.buses.find((b) => b.id === managingId)

  const create = async () => {
    if (!form.number.trim()) return toast('Bus number is required.', 'error')
    const res = await addBus({ ...form, number: form.number.toUpperCase() })
    if (res.ok) {
      setAdding(false)
      setForm({ number: '', model: '', capacity: '', routeName: '', color: '#0ea5e9' })
      setManagingId(res.bus.id)
    }
  }

  return (
    <>
      <PageHeader title="Buses" subtitle="All buses, their drivers, photos and routes." actions={<Button onClick={() => setAdding(true)}>+ Add bus</Button>} />

      {db.buses.length === 0 ? (
        <Empty icon="🚌" title="No buses yet" />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {db.buses.map((b) => {
            const driver = db.users.find((u) => u.id === b.driverId)
            const riders = db.students.filter((s) => s.busId === b.id).length
            const live = isLive(tracking[b.id], now)
            return (
              <article key={b.id} className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
                <div className="relative aspect-video bg-slate-100">
                  {b.images?.[0] ? (
                    <img src={b.images[0]} alt={b.number} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-6xl">🚌</div>
                  )}
                  <div className="absolute left-3 top-3">{live ? <Badge color="green" dot>Live</Badge> : <Badge>Offline</Badge>}</div>
                  {b.images?.length > 1 && <span className="absolute bottom-2 right-2 rounded bg-black/60 px-2 py-0.5 text-xs text-white">+{b.images.length - 1} photos</span>}
                </div>
                <div className="p-4">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full" style={{ background: b.color }} />
                    <h3 className="font-semibold">{b.number}</h3>
                  </div>
                  <p className="text-sm text-slate-500">
                    {b.model || 'Model n/a'} · {b.routeName || 'No route name'}
                  </p>
                  <dl className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-lg bg-slate-50 p-2">
                      <dt className="text-slate-500">Students</dt>
                      <dd className="text-base font-semibold">
                        {riders}/{b.capacity || '?'}
                      </dd>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-2">
                      <dt className="text-slate-500">Stops</dt>
                      <dd className="text-base font-semibold">{b.stops.length}</dd>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-2">
                      <dt className="text-slate-500">Driver</dt>
                      <dd className="truncate text-sm font-semibold">{driver?.name.split(' ')[0] ?? '—'}</dd>
                    </div>
                  </dl>
                  <div className="mt-4 flex gap-2">
                    <Button size="sm" className="flex-1" onClick={() => setManagingId(b.id)}>
                      Manage
                    </Button>
                    <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => setDeleting(b)}>
                      Delete
                    </Button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      <Modal open={Boolean(managing)} onClose={() => setManagingId(null)} title={`Manage ${managing?.number ?? ''}`} size="xl">
        {managing && <BusEditor bus={managing} />}
      </Modal>

      <Modal
        open={adding}
        onClose={() => setAdding(false)}
        title="Add bus"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdding(false)}>
              Cancel
            </Button>
            <Button onClick={create}>Create & set up route</Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Registration number" value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} />
          <Input label="Make / model" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} />
          <Input label="Capacity" type="number" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} />
          <Input label="Route name" value={form.routeName} onChange={(e) => setForm({ ...form, routeName: e.target.value })} />
        </div>
      </Modal>

      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete bus?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                deleteBus(deleting.id)
                setDeleting(null)
              }}
            >
              Delete
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          <b>{deleting?.number}</b> will be removed. Its students stay in the system but will have no bus.
        </p>
      </Modal>
    </>
  )
}
