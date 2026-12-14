import { useState } from 'react'
import { Link } from 'react-router-dom'
import { NEAR_RADIUS_M, isLive, useApp, useNow } from '../../store/AppContext'
import MetroLine from '../../components/MetroLine'
import { Avatar, Badge, Button, Card, Empty, PageHeader, Segmented, Select } from '../../components/ui'
import HeroBanner from '../../components/HeroBanner'
import { formatDistance, haversine } from '../../lib/geo'
import { dateKey, fmtTime, timeAgo } from '../../lib/utils'
import { NoBus, useMyBus } from './shared'

const SPEEDS = [
  { value: 1, label: 'Real time (1×)' },
  { value: 5, label: 'Fast (5×)' },
  { value: 10, label: 'Demo (10×)' },
  { value: 20, label: 'Very fast (20×)' },
]

export default function DriverTrip() {
  const { db, tracking, localTrips, startTrip, stopTrip, markAttendance, markAllBoarded, resetToday, toast } = useApp()
  const now = useNow(2000)
  const { bus, students } = useMyBus()
  const [mode, setMode] = useState('simulate')
  const [timeScale, setTimeScale] = useState(10)
  const [autoDrop, setAutoDrop] = useState(true)

  if (!bus)
    return (
      <>
        <PageHeader title="Today's trip" />
        <NoBus />
      </>
    )

  const t = tracking[bus.id]
  const live = isLive(t, now)
  const runningHere = Boolean(localTrips[bus.id])
  const day = db.attendance[dateKey()] ?? {}

  const counts = students.reduce(
    (acc, s) => {
      const r = day[s.id]
      if (!r) acc.pending++
      else if (r.status === 'absent') acc.absent++
      else if (r.droppedAt) acc.dropped++
      else acc.onBoard++
      return acc
    },
    { pending: 0, onBoard: 0, dropped: 0, absent: 0 },
  )

  const start = async () => {
    if (counts.onBoard === 0 && counts.pending > 0) toast('Tip: mark students as boarded so parents get distance and drop alerts.', 'info')
    const res = await startTrip(bus.id, { mode, timeScale, speedKmh: 30, autoDrop })
    if (!res.ok) toast(res.error, 'error')
  }

  const reset = async () => {
    if (runningHere || live) await stopTrip(bus.id)
    if ((await resetToday(bus.id)).ok) toast("Today's attendance for this bus was cleared.", 'info')
  }

  return (
    <>
      <HeroBanner
        scene="driver"
        busColors={[bus.color]}
        eyebrow={new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}
        title="Today's trip"
        subtitle={`${bus.number} · ${bus.routeName || 'No route name'}`}
        chips={[
          { label: live ? 'Trip running' : 'Not running', dot: live ? 'bg-emerald-300 animate-pulse' : 'bg-slate-300' },
          { label: `${counts.onBoard} on board` },
          { label: `${counts.dropped} dropped` },
          ...(live && t.progress != null ? [{ label: `${Math.round(t.progress * 100)}% of route` }] : []),
        ]}
      />

      <div className="grid gap-4 sm:grid-cols-4">
        <Counter label="Waiting" value={counts.pending} tone="text-slate-700" />
        <Counter label="On board" value={counts.onBoard} tone="text-sky-600" />
        <Counter label="Dropped" value={counts.dropped} tone="text-emerald-600" />
        <Counter label="Absent" value={counts.absent} tone="text-rose-600" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[380px_1fr]">
        <Card title="Trip controls" actions={live ? <Badge color="green" dot>Live</Badge> : <Badge>Not running</Badge>}>
          <div className="space-y-4">
            <div>
              <p className="mb-1 text-sm font-medium text-slate-700">Location source</p>
              <Segmented
                value={mode}
                onChange={setMode}
                options={[
                  { value: 'simulate', label: '🧪 Simulate route' },
                  { value: 'gps', label: '📡 Device GPS' },
                ]}
              />
              <p className="mt-1 text-xs text-slate-500">
                {mode === 'gps' ? "Uses this phone's GPS. Keep this tab open during the trip." : 'Drives the bus along the saved route stops so you can test alerts.'}
              </p>
            </div>
            {mode === 'simulate' && (
              <Select label="Simulation speed" value={timeScale} onChange={(e) => setTimeScale(Number(e.target.value))} disabled={runningHere}>
                {SPEEDS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </Select>
            )}
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-0.5 rounded" checked={autoDrop} onChange={(e) => setAutoDrop(e.target.checked)} disabled={runningHere} />
              <span>
                Auto-mark <b>dropped</b> when the bus reaches a student&apos;s home
                <span className="block text-xs text-slate-500">You can always mark drops manually below.</span>
              </span>
            </label>

            {runningHere ? (
              <Button variant="danger" className="w-full" size="lg" onClick={() => stopTrip(bus.id)}>
                ⏹ Stop trip
              </Button>
            ) : (
              <Button variant="success" className="w-full" size="lg" onClick={start}>
                ▶ Start trip
              </Button>
            )}
            {live && !runningHere && <p className="text-xs text-amber-600">This bus is being tracked from another device or tab.</p>}

            {live && t.progress != null && (
              <div>
                <div className="mb-1 flex justify-between text-xs text-slate-500">
                  <span>Route progress</span>
                  <span>{Math.round(t.progress * 100)}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${t.progress * 100}%` }} />
                </div>
              </div>
            )}
            {t && (
              <p className="text-xs text-slate-500">
                Last position {timeAgo(t.updatedAt, now)}
                {t.speedKmh ? ` · ${t.speedKmh} km/h` : ''}
                {t.accuracy ? ` · ±${Math.round(t.accuracy)} m` : ''}
              </p>
            )}

            <div className="flex gap-2 border-t border-slate-100 pt-4">
              <Button variant="secondary" size="sm" className="flex-1" onClick={() => markAllBoarded(bus.id)} disabled={counts.pending === 0}>
                ✓ Mark all boarded
              </Button>
              <Button variant="ghost" size="sm" className="flex-1" onClick={reset}>
                ↺ Reset today
              </Button>
            </div>
          </div>
        </Card>

        <Card title="Drop line" subtitle="Children's drop-off points in route order" actions={live ? <Badge color="green" dot>Bus moving</Badge> : null}>
          {bus.stops.length === 0 ? (
            <Empty icon="🗺️" title="No route stops yet" text="Add stops to your route before starting a simulated trip." action={<Link to="/driver/bus"><Button>Edit route</Button></Link>} />
          ) : (
            <MetroLine db={db} bus={bus} students={students} tracking={t} live={live} day={day} onDrop={(id) => markAttendance(id, 'dropped')} />
          )}
        </Card>
      </div>

      <Card title="Students on this bus" subtitle="Mark attendance as students board. Parents are notified instantly." className="mt-6" bodyClassName="p-0">
        {students.length === 0 ? (
          <div className="p-5">
            <Empty icon="🎒" title="No students yet" action={<Link to="/driver/students"><Button>Add students</Button></Link>} />
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {students.map((s) => {
              const r = day[s.id]
              const dist = live && s.home ? haversine(t, s.home) : null
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-4 px-5 py-3">
                  <Avatar name={s.name} src={s.photo} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{s.name}</p>
                    <p className="truncate text-xs text-slate-500">
                      Grade {s.grade} · {s.home?.address || 'No address'}
                      {dist != null && (
                        <span className={dist <= NEAR_RADIUS_M ? 'font-semibold text-amber-600' : ''}> · {formatDistance(dist)} away</span>
                      )}
                    </p>
                  </div>
                  <StatusBadge r={r} />
                  <div className="flex gap-1.5">
                    {!r && (
                      <>
                        <Button size="sm" onClick={() => markAttendance(s.id, 'present')}>
                          Boarded
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => markAttendance(s.id, 'absent')}>
                          Absent
                        </Button>
                      </>
                    )}
                    {r?.status === 'present' && !r.droppedAt && (
                      <Button size="sm" variant="success" onClick={() => markAttendance(s.id, 'dropped')}>
                        Dropped
                      </Button>
                    )}
                    {r && (
                      <Button size="sm" variant="ghost" onClick={() => markAttendance(s.id, null)} title="Undo">
                        ↺
                      </Button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Card>
    </>
  )
}

function StatusBadge({ r }) {
  if (!r) return <Badge>Waiting</Badge>
  if (r.status === 'absent') return <Badge color="red">Absent</Badge>
  if (r.droppedAt) return <Badge color="green">Dropped {fmtTime(r.droppedAt)}</Badge>
  return <Badge color="blue">On board {fmtTime(r.boardedAt)}</Badge>
}

const COUNTER_BARS = {
  'text-slate-700': 'from-slate-300 to-slate-400',
  'text-sky-600': 'from-sky-400 to-blue-500',
  'text-emerald-600': 'from-emerald-400 to-teal-500',
  'text-rose-600': 'from-rose-400 to-pink-500',
}

function Counter({ label, value, tone }) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80 transition duration-300 hover:-translate-y-1 hover:shadow-lg">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`text-3xl font-extrabold ${tone}`}>{value}</p>
      <div className={`absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r ${COUNTER_BARS[tone]}`} />
    </div>
  )
}
