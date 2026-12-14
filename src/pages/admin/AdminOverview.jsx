import { useState } from 'react'
import { Link } from 'react-router-dom'
import { busPath, isLive, useApp, useNow } from '../../store/AppContext'
import BusMap from '../../components/BusMap'
import { Badge, Button, Card, Modal, Stat } from '../../components/ui'
import HeroBanner from '../../components/HeroBanner'
import { dateKey, timeAgo } from '../../lib/utils'

export default function AdminOverview() {
  const { db, tracking, resetDemo, toast } = useApp()
  const now = useNow(2000)
  const [confirmReset, setConfirmReset] = useState(false)
  const day = db.attendance[dateKey()] ?? {}

  const parents = db.users.filter((u) => u.role === 'parent')
  const pending = parents.filter((u) => u.status === 'pending')
  const liveBuses = db.buses.filter((b) => isLive(tracking[b.id], now))
  const present = db.students.filter((s) => day[s.id]?.status === 'present').length
  const absent = db.students.filter((s) => day[s.id]?.status === 'absent').length

  const doReset = async () => {
    setConfirmReset(false)
    if ((await resetDemo()).ok) toast('Demo data restored.', 'success')
  }

  return (
    <>
      <HeroBanner
        scene="admin"
        busColors={db.buses.map((b) => b.color)}
        eyebrow={db.school.name}
        title="Admin overview"
        subtitle="Track every bus, approve parents and keep the fleet running."
        actions={
          <Button variant="ghost" onClick={() => setConfirmReset(true)}>
            ↺ Reset demo data
          </Button>
        }
        chips={[
          { label: `${liveBuses.length} of ${db.buses.length} buses live`, dot: liveBuses.length ? 'bg-emerald-300 animate-pulse' : 'bg-slate-300' },
          { label: `${present} students on the bus today` },
          ...(pending.length ? [{ label: `${pending.length} parent${pending.length > 1 ? 's' : ''} waiting`, dot: 'bg-amber-300' }] : []),
        ]}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon="🚌" label="Buses live now" value={`${liveBuses.length} / ${db.buses.length}`} tone="amber" />
        <Stat icon="🎒" label="Students" value={db.students.length} hint={`${db.students.filter((s) => s.parentId).length} linked to a parent account`} tone="blue" />
        <Stat icon="✅" label="Today on the bus" value={present} hint={`${absent} absent · ${db.students.length - present - absent} not marked`} tone="green" />
        <Link to="/admin/parents">
          <Stat icon="👪" label="Parents awaiting access" value={pending.length} hint={`${parents.filter((p) => p.status === 'approved').length} approved`} tone={pending.length ? 'red' : 'indigo'} />
        </Link>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_400px]">
        <Card title="All buses – live map" bodyClassName="p-3">
          <BusMap
            school={db.school}
            routes={db.buses.map((b) => ({ id: b.id, points: busPath(db, b), color: b.color, dashed: !isLive(tracking[b.id], now) }))}
            buses={liveBuses.map((b) => ({ id: b.id, label: b.number, lat: tracking[b.id].lat, lng: tracking[b.id].lng, active: true, popup: `${b.number} · ${b.routeName}` }))}
            className="h-[30rem]"
          />
        </Card>

        <Card title="Fleet status" bodyClassName="p-0">
          <ul className="divide-y divide-slate-100">
            {db.buses.map((b) => {
              const t = tracking[b.id]
              const live = isLive(t, now)
              const driver = db.users.find((u) => u.id === b.driverId)
              const riders = db.students.filter((s) => s.busId === b.id)
              const onBoard = riders.filter((s) => day[s.id]?.status === 'present' && !day[s.id].droppedAt).length
              const dropped = riders.filter((s) => day[s.id]?.droppedAt).length
              return (
                <li key={b.id} className="px-5 py-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded-full" style={{ background: b.color }} />
                      <p className="font-semibold">{b.number}</p>
                    </div>
                    {live ? (
                      <Badge color="green" dot>
                        Live {t.mode === 'gps' ? '· GPS' : '· Sim'}
                      </Badge>
                    ) : (
                      <Badge>Offline</Badge>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-500">
                    {driver?.name ?? 'No driver'} · {b.routeName}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {riders.length} students · {onBoard} on board · {dropped} dropped · updated {timeAgo(t?.updatedAt, now)}
                  </p>
                  {live && t.progress != null && (
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full transition-all" style={{ width: `${t.progress * 100}%`, background: b.color }} />
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </Card>
      </div>

      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset demo data?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmReset(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={doReset}>
              Reset everything
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">All buses, students, users, photos, attendance and notifications in this browser will be replaced with the original demo data.</p>
      </Modal>
    </>
  )
}
