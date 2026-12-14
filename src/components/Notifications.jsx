import { useEffect, useRef, useState } from 'react'
import { useApp } from '../store/AppContext'
import { beep, timeAgo } from '../lib/utils'
import { Button, cx } from './ui'

export const NOTIFICATION_STYLE = {
  near: { icon: '📍', ring: 'ring-amber-300', bg: 'bg-amber-50', text: 'text-amber-800' },
  dropped: { icon: '🏠', ring: 'ring-emerald-300', bg: 'bg-emerald-50', text: 'text-emerald-800' },
  boarded: { icon: '🚌', ring: 'ring-sky-300', bg: 'bg-sky-50', text: 'text-sky-800' },
  absent: { icon: '⚠️', ring: 'ring-rose-300', bg: 'bg-rose-50', text: 'text-rose-800' },
  info: { icon: '🔔', ring: 'ring-slate-200', bg: 'bg-white', text: 'text-slate-800' },
  success: { icon: '✅', ring: 'ring-emerald-300', bg: 'bg-emerald-50', text: 'text-emerald-800' },
  error: { icon: '⛔', ring: 'ring-rose-300', bg: 'bg-rose-50', text: 'text-rose-800' },
}

const styleFor = (type) => NOTIFICATION_STYLE[type] ?? NOTIFICATION_STYLE.info

/**
 * Watches the signed-in user's notifications. New ones (including ones written by
 * another tab, e.g. the driver) pop up as a toast, a browser notification and a beep.
 */
export function useLiveAlerts() {
  const { db, currentUser, toast } = useApp()
  const seen = useRef(null)

  useEffect(() => {
    if (!currentUser) {
      seen.current = null
      return
    }
    const mine = db.notifications.filter((n) => n.userId === currentUser.id)
    if (!seen.current || seen.current.userId !== currentUser.id) {
      seen.current = { userId: currentUser.id, ids: new Set(mine.map((n) => n.id)) }
      return
    }
    const fresh = mine.filter((n) => !seen.current.ids.has(n.id))
    fresh.forEach((n) => {
      seen.current.ids.add(n.id)
      toast(n.message, n.type, n.title)
      if ('Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification(n.title, { body: n.message, icon: '/bus.svg', tag: n.id })
        } catch {
          /* some mobile browsers only allow notifications from a service worker */
        }
      }
    })
    if (fresh.some((n) => n.type === 'near' || n.type === 'dropped')) beep()
  }, [db.notifications, currentUser, toast])
}

export function NotificationPermission() {
  const supported = typeof window !== 'undefined' && 'Notification' in window
  const [perm, setPerm] = useState(supported ? Notification.permission : 'unsupported')
  if (!supported) return <span className="text-xs text-slate-500">Browser alerts not supported</span>
  if (perm === 'granted') return <span className="text-xs font-medium text-emerald-600">🔔 Browser alerts on</span>
  if (perm === 'denied') return <span className="text-xs text-rose-600">Alerts blocked in browser settings</span>
  return (
    <Button size="sm" variant="warning" onClick={() => Notification.requestPermission().then(setPerm)}>
      🔔 Enable alerts
    </Button>
  )
}

export function NotificationItem({ n, compact }) {
  const s = styleFor(n.type)
  return (
    <div className={cx('flex gap-3 rounded-xl p-3 ring-1', s.bg, s.ring, !n.read && 'shadow-sm')}>
      <div className="text-xl leading-none">{s.icon}</div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className={cx('text-sm font-semibold', s.text)}>{n.title}</p>
          {!n.read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-accent-500" aria-label="unread" />}
        </div>
        <p className={cx('text-sm text-slate-600', compact && 'line-clamp-2')}>{n.message}</p>
        <p className="mt-1 text-xs text-slate-400">{timeAgo(n.createdAt)}</p>
      </div>
    </div>
  )
}

export function NotificationBell() {
  const { db, currentUser, markNotificationsRead } = useApp()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const mine = db.notifications.filter((n) => n.userId === currentUser?.id)
  const unread = mine.filter((n) => !n.read).length

  useEffect(() => {
    if (!open) return
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="relative rounded-full p-2 text-xl hover:bg-slate-100" aria-label="Notifications">
        🔔
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-[1500] mt-2 w-[22rem] max-w-[calc(100vw-2rem)] rounded-2xl bg-white p-3 shadow-xl ring-1 ring-slate-200">
          <div className="mb-2 flex items-center justify-between px-1">
            <p className="font-semibold">Notifications</p>
            {unread > 0 && (
              <button className="text-xs font-medium text-accent-600 hover:underline" onClick={() => markNotificationsRead(currentUser.id)}>
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-96 space-y-2 overflow-y-auto">
            {mine.length === 0 && <p className="px-1 py-6 text-center text-sm text-slate-500">No notifications yet.</p>}
            {mine.slice(0, 20).map((n) => (
              <NotificationItem key={n.id} n={n} compact />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export function Toasts() {
  const { toasts, dismissToast } = useApp()
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[3000] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-4 sm:items-end">
      {toasts.map((t) => {
        const s = styleFor(t.type)
        return (
          <div key={t.id} className={cx('pointer-events-auto flex w-full max-w-sm gap-3 rounded-xl p-4 shadow-lg ring-1', s.bg, s.ring)}>
            <div className="text-xl leading-none">{s.icon}</div>
            <div className="min-w-0 flex-1">
              {t.title && <p className={cx('text-sm font-semibold', s.text)}>{t.title}</p>}
              <p className="text-sm text-slate-700">{t.message}</p>
            </div>
            <button onClick={() => dismissToast(t.id)} className="self-start text-slate-400 hover:text-slate-600" aria-label="Dismiss">
              ✕
            </button>
          </div>
        )
      })}
    </div>
  )
}
