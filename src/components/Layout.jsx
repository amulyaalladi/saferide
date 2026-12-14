import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useApp } from '../store/AppContext'
import { NotificationBell, useLiveAlerts } from './Notifications'
import { Avatar, Badge, cx } from './ui'

const NAV = {
  parent: [
    { to: '/parent', label: 'Live tracking', icon: '🗺️', end: true },
    { to: '/parent/attendance', label: 'Attendance', icon: '📅' },
    { to: '/parent/notifications', label: 'Notifications', icon: '🔔' },
  ],
  driver: [
    { to: '/driver', label: "Today's trip", icon: '🚦', end: true },
    { to: '/driver/bus', label: 'Bus details', icon: '🚌' },
    { to: '/driver/students', label: 'Students', icon: '🎒' },
  ],
  admin: [
    { to: '/admin', label: 'Overview', icon: '📊', end: true },
    { to: '/admin/parents', label: 'Parents & access', icon: '👪' },
    { to: '/admin/drivers', label: 'Drivers', icon: '🧑‍✈️' },
    { to: '/admin/buses', label: 'Buses', icon: '🚌' },
    { to: '/admin/students', label: 'Students', icon: '🎒' },
    { to: '/admin/activity', label: 'Activity log', icon: '📜' },
  ],
}

const ROLE_BADGE = { parent: 'indigo', driver: 'amber', admin: 'green' }

export default function Layout() {
  const { currentUser, logout, db } = useApp()
  const navigate = useNavigate()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  useLiveAlerts()

  // Close the mobile menu whenever the route changes.
  useEffect(() => setMenuOpen(false), [location.pathname])

  // Apply the role colour theme to the whole page (including toasts and modals).
  useEffect(() => {
    document.documentElement.dataset.theme = currentUser.role
    return () => delete document.documentElement.dataset.theme
  }, [currentUser.role])

  const items = NAV[currentUser.role]
  const pendingParents = db.users.filter((u) => u.role === 'parent' && u.status === 'pending').length
  const badgeFor = (to) => (to === '/admin/parents' && pendingParents > 0 ? pendingParents : null)

  const doLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-[1200] border-b border-slate-200/70 bg-white/80 shadow-sm shadow-slate-900/5 backdrop-blur-md">
        <div className="h-1 bg-gradient-to-r from-accent-500 via-accent2-500 to-accent-600" />
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
          <Brand />

          {/* Desktop links */}
          <nav className="hidden flex-1 items-center justify-center gap-1 lg:flex" aria-label="Main">
            {items.map((it) => (
              <NavLink
                key={it.to}
                to={it.to}
                end={it.end}
                className={({ isActive }) =>
                  cx(
                    'relative flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-medium transition duration-200',
                    isActive
                      ? 'bg-gradient-to-r from-accent-600 to-accent2-500 text-white shadow-md shadow-accent-600/30'
                      : 'text-slate-600 hover:-translate-y-px hover:bg-accent-50 hover:text-accent-700',
                  )
                }
              >
                <span className="hidden xl:inline">{it.icon}</span>
                {it.label}
                {badgeFor(it.to) && <Badge color="amber">{badgeFor(it.to)}</Badge>}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2 lg:ml-0">
            <Badge color={ROLE_BADGE[currentUser.role]} className="hidden capitalize sm:inline-flex">
              {currentUser.role}
            </Badge>
            <NotificationBell />
            <div className="hidden lg:block">
              <UserMenu user={currentUser} onLogout={doLogout} />
            </div>
            <button
              className="rounded-lg p-2 text-xl hover:bg-slate-100 lg:hidden"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
            >
              {menuOpen ? '✕' : '☰'}
            </button>
          </div>
        </div>

        {/* Mobile / tablet menu, drops down under the bar */}
        {menuOpen && (
          <div className="border-t border-slate-100 bg-white px-4 pb-4 pt-2 shadow-lg lg:hidden">
            <nav className="grid gap-1 sm:grid-cols-2" aria-label="Main">
              {items.map((it) => (
                <NavLink
                  key={it.to}
                  to={it.to}
                  end={it.end}
                  className={({ isActive }) =>
                    cx(
                      'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                      isActive ? 'bg-gradient-to-r from-accent-600 to-accent2-500 text-white shadow-md' : 'text-slate-700 hover:bg-accent-50',
                    )
                  }
                >
                  <span className="text-lg">{it.icon}</span>
                  <span className="flex-1">{it.label}</span>
                  {badgeFor(it.to) && <Badge color="amber">{badgeFor(it.to)}</Badge>}
                </NavLink>
              ))}
            </nav>
            <div className="mt-3 flex items-center gap-3 rounded-xl bg-slate-50 p-3">
              <Avatar name={currentUser.name} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{currentUser.name}</p>
                <p className="truncate text-xs text-slate-500">{currentUser.email}</p>
              </div>
              <button onClick={doLogout} className="rounded-lg px-3 py-1.5 text-sm font-medium text-rose-600 hover:bg-rose-50">
                Log out
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-7xl p-4 sm:p-6">
        <Outlet />
      </main>
    </div>
  )
}

export function Brand({ compact }) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      <div className="flex h-9 w-9 -rotate-6 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-orange-500 text-xl shadow-md shadow-orange-500/30 transition-transform hover:rotate-0">🚌</div>
      {!compact && (
        <div>
          <p className="bg-gradient-to-r from-accent-700 to-accent2-600 bg-clip-text text-lg font-extrabold leading-tight text-transparent">SafeRide</p>
          <p className="hidden text-xs text-slate-500 sm:block">School bus tracker</p>
        </div>
      )}
      {compact && <p className="font-bold">SafeRide</p>}
    </div>
  )
}

function UserMenu({ user, onLogout }) {
  const { db } = useApp()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false)
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-full p-0.5 pr-2 transition hover:bg-slate-100"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Avatar name={user.name} size="sm" />
        <span className="hidden max-w-[8rem] truncate text-sm font-medium xl:inline">{user.name.split(' ')[0]}</span>
        <span className="text-xs text-slate-400">▾</span>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-[1500] mt-2 w-64 rounded-2xl bg-white p-2 shadow-xl ring-1 ring-slate-200">
          <div className="px-3 py-2">
            <p className="truncate text-sm font-semibold">{user.name}</p>
            <p className="truncate text-xs text-slate-500">{user.email}</p>
            <p className="mt-1 truncate text-xs text-slate-400">{db.school.name}</p>
          </div>
          <div className="my-1 border-t border-slate-100" />
          <button role="menuitem" onClick={onLogout} className="w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-rose-600 hover:bg-rose-50">
            Log out
          </button>
        </div>
      )}
    </div>
  )
}
