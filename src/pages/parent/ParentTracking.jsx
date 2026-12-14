import { useState } from 'react'
import { Link } from 'react-router-dom'
import { busPath, getAlertPrefs, isLive, useApp, useNow } from '../../store/AppContext'
import AlertPreferences from '../../components/AlertPreferences'
import BusMap from '../../components/BusMap'
import LocationPicker from '../../components/LocationPicker'
import { NotificationItem, NotificationPermission } from '../../components/Notifications'
import { Avatar, Badge, Button, Card, Empty, Modal, PageHeader } from '../../components/ui'
import HeroBanner from '../../components/HeroBanner'
import { etaMinutes, formatDistance, haversine, isValidCoord } from '../../lib/geo'
import { dateKey, fmtTime, timeAgo } from '../../lib/utils'
import { ChildPicker, NoChildren, useMyChildren } from './shared'

export default function ParentTracking() {
  const { db, tracking, currentUser, setStudentHome, toast } = useApp()
  const now = useNow(3000)
  const { children, selected: child, select } = useMyChildren()
  const [follow, setFollow] = useState(true)
  const [editingHome, setEditingHome] = useState(false)
  const [homeDraft, setHomeDraft] = useState(null)

  if (!child)
    return (
      <>
        <PageHeader title={`Hi, ${currentUser.name.split(' ')[0]} 👋`} />
        <NoChildren />
      </>
    )

  const bus = db.buses.find((b) => b.id === child.busId)
  const driver = db.users.find((u) => u.id === bus?.driverId)
  const t = bus ? tracking[bus.id] : null
  const live = isLive(t, now)
  const rec = db.attendance[dateKey()]?.[child.id]
  const distance = live && child.home ? haversine(t, child.home) : null
  const alertDistances = getAlertPrefs(currentUser).distances
  // Smallest chosen alert zone the bus is currently inside.
  const insideZone = distance != null ? [...alertDistances].reverse().find((m) => distance <= m) : undefined
  const withinRadius = insideZone != null
  const path = busPath(db, bus)

  const status = rec?.status === 'absent'
    ? { label: 'Absent today', color: 'red', icon: '⚠️' }
    : rec?.droppedAt
      ? { label: `Dropped at ${fmtTime(rec.droppedAt)}`, color: 'green', icon: '🏠' }
      : rec?.status === 'present'
        ? { label: `On the bus since ${fmtTime(rec.boardedAt)}`, color: 'blue', icon: '🚌' }
        : { label: 'Not boarded yet', color: 'slate', icon: '⏳' }

  const recent = db.notifications.filter((n) => n.userId === currentUser.id && (!n.meta?.studentId || n.meta.studentId === child.id)).slice(0, 5)

  const openHomeEditor = () => {
    setHomeDraft(child.home ?? { address: '', lat: '', lng: '' })
    setEditingHome(true)
  }

  const saveHome = async () => {
    if (!isValidCoord(homeDraft.lat, homeDraft.lng)) return toast('Pick a location on the map first.', 'error')
    const res = await setStudentHome(child.id, homeDraft)
    if (res.ok) {
      toast('Home location saved. Alerts will use the new location.', 'success')
      setEditingHome(false)
    }
  }

  return (
    <>
      <HeroBanner
        scene="parent"
        busColors={[bus?.color]}
        eyebrow={`Hi, ${currentUser.name.split(' ')[0]} 👋`}
        title="Live bus tracking"
        subtitle="Get alerts at the distances you choose and when your child is dropped."
        actions={<NotificationPermission />}
        chips={[
          { label: live ? 'Bus is live' : 'Bus offline', dot: live ? 'bg-emerald-300 animate-pulse' : 'bg-slate-300' },
          { label: status.label },
          ...(distance != null ? [{ label: `${formatDistance(distance)} from home` }] : []),
        ]}
      />
      <ChildPicker items={children} selected={child} onSelect={select} />

      <div className="grid gap-4 md:grid-cols-3">
        <div className="flex items-center gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 transition duration-300 hover:-translate-y-1 hover:shadow-lg">
          <Avatar name={child.name} src={child.photo} size="lg" />
          <div className="min-w-0">
            <p className="truncate font-semibold">{child.name}</p>
            <p className="text-sm text-slate-500">Grade {child.grade}</p>
            <Badge color={status.color} className="mt-1">
              {status.icon} {status.label}
            </Badge>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">Bus</p>
            {live ? (
              <Badge color="green" dot>
                Live
              </Badge>
            ) : (
              <Badge>Offline</Badge>
            )}
          </div>
          <p className="mt-1 text-xl font-bold">{bus?.number ?? 'Not assigned'}</p>
          <p className="text-sm text-slate-500">
            {driver ? (
              <>
                {driver.name} ·{' '}
                <a href={`tel:${driver.phone}`} className="text-accent-600 hover:underline">
                  {driver.phone}
                </a>
              </>
            ) : (
              'No driver assigned'
            )}
          </p>
          <p className="mt-1 text-xs text-slate-400">Last update {timeAgo(t?.updatedAt, now)}</p>
        </div>

        <div className={`rounded-2xl p-5 shadow-sm ring-1 ${withinRadius ? 'bg-amber-50 ring-amber-300' : 'bg-white ring-slate-200'}`}>
          <p className="text-sm text-slate-500">Distance to home</p>
          <p className="mt-1 text-3xl font-bold">{distance != null ? formatDistance(distance) : '—'}</p>
          <p className="text-sm text-slate-500">
            {distance != null
              ? `About ${etaMinutes(distance, t.speedKmh || 25)} min away`
              : child.home
                ? 'Shown when the bus is live'
                : 'Set your home location to get alerts'}
          </p>
          {withinRadius && !rec?.droppedAt && <Badge color="amber" className="mt-2">📍 Within {formatDistance(insideZone)} – get ready!</Badge>}
        </div>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_360px]">
        <Card
          title="Map"
          actions={
            <>
              <label className="flex items-center gap-2 text-sm text-slate-600">
                <input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} className="rounded" />
                Follow bus
              </label>
              <Button size="sm" variant="secondary" onClick={openHomeEditor}>
                🏠 {child.home ? 'Change home' : 'Set home'}
              </Button>
            </>
          }
          bodyClassName="p-3"
        >
          <BusMap
            school={db.school}
            routes={bus ? [{ id: bus.id, points: path, color: bus.color }] : []}
            stops={bus?.stops ?? []}
            homes={child.home ? [{ id: child.id, label: `${child.name}'s home`, ...child.home, radii: alertDistances }] : []}
            buses={live ? [{ id: bus.id, label: bus.number, lat: t.lat, lng: t.lng, active: true }] : []}
            follow={follow && live ? bus.id : null}
            className="h-[28rem]"
          />
          <p className="mt-2 px-2 text-xs text-slate-500">
            {alertDistances.length
              ? `Dashed circles are your alert zones (${alertDistances.map(formatDistance).join(', ')}) around home.`
              : 'Distance alerts are off. Turn them on in Alert preferences.'}
          </p>
        </Card>

        <div className="space-y-6">
          <AlertPreferences />
          <Card title="Recent alerts" actions={<Link to="/parent/notifications" className="text-sm font-medium text-accent-600 hover:underline">View all</Link>}>
            {recent.length ? (
              <div className="space-y-2">
                {recent.map((n) => (
                  <NotificationItem key={n.id} n={n} compact />
                ))}
              </div>
            ) : (
              <Empty icon="🔕" title="No alerts yet" />
            )}
          </Card>

          {bus?.images?.length > 0 && (
            <Card title="Your child's bus">
              <div className="grid grid-cols-3 gap-2">
                {bus.images.slice(0, 6).map((src, i) => (
                  <img key={i} src={src} alt={`Bus ${bus.number} photo ${i + 1}`} className="aspect-square w-full rounded-lg object-cover" />
                ))}
              </div>
              <p className="mt-3 text-sm text-slate-500">
                {bus.model} · {bus.routeName}
              </p>
            </Card>
          )}
        </div>
      </div>

      <Modal
        open={editingHome}
        onClose={() => setEditingHome(false)}
        title="Home / drop location"
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditingHome(false)}>
              Cancel
            </Button>
            <Button onClick={saveHome}>Save location</Button>
          </>
        }
      >
        {homeDraft && (
          <div className="space-y-3">
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">Address</span>
              <input
                className="block w-full rounded-lg border-0 px-3 py-2 text-sm shadow-sm ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-accent-600"
                value={homeDraft.address ?? ''}
                onChange={(e) => setHomeDraft((h) => ({ ...h, address: e.target.value }))}
              />
            </label>
            <LocationPicker value={homeDraft} onChange={setHomeDraft} school={db.school} stops={bus?.stops ?? []} route={bus ? { id: 'r', points: path, color: bus.color } : null} />
          </div>
        )}
      </Modal>
    </>
  )
}
