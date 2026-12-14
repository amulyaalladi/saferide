import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useApp } from '../store/AppContext'
import { Brand } from '../components/Layout'
import { Button, Input } from '../components/ui'
import Scene2D from '../components/Scene2D'

// Each card previews the colour theme of that dashboard.
const DEMO = [
  { role: 'Admin', email: 'admin@saferide.com', password: 'admin123', icon: '🛡️', tile: 'from-teal-500 to-sky-500', ring: 'hover:ring-teal-300' },
  { role: 'Driver', email: 'ravi@saferide.com', password: 'driver123', icon: '🧑‍✈️', tile: 'from-orange-500 to-amber-400', ring: 'hover:ring-orange-300' },
  { role: 'Parent', email: 'priya@parent.com', password: 'parent123', icon: '👪', tile: 'from-indigo-500 to-fuchsia-500', ring: 'hover:ring-indigo-300' },
]

export default function Login() {
  const { login, currentUser } = useApp()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (currentUser) return <Navigate to={`/${currentUser.role}`} replace />

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    const res = await login(email, password)
    setBusy(false)
    if (!res.ok) setError(res.error)
    else navigate(`/${res.user.role}`)
  }

  return (
    <AuthShell>
      <h1 className="bg-gradient-to-r from-slate-900 via-accent-700 to-accent2-600 bg-clip-text text-3xl font-extrabold text-transparent">Welcome back</h1>
      <p className="mt-1 text-sm text-slate-500">Sign in to track the school bus.</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <Input label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Input label="Password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
        <Button type="submit" className="w-full" size="lg" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
      <p className="mt-4 text-center text-sm text-slate-500">
        Parent without an account?{' '}
        <Link to="/register" className="font-semibold text-accent-600 hover:underline">
          Request access
        </Link>
      </p>

      <div className="mt-8 border-t border-slate-100 pt-6">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Demo accounts</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {DEMO.map((d) => (
            <button
              key={d.role}
              type="button"
              onClick={() => {
                setEmail(d.email)
                setPassword(d.password)
                setError('')
              }}
              className={`group rounded-xl bg-white p-3 text-left shadow-sm ring-1 ring-slate-200 transition duration-200 hover:-translate-y-1 hover:shadow-lg ${d.ring} ${email === d.email ? 'ring-2 ring-accent-400' : ''}`}
            >
              <span className={`flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br text-lg shadow-md transition-transform group-hover:-rotate-6 ${d.tile}`}>{d.icon}</span>
              <p className="text-sm font-semibold">{d.role}</p>
              <p className="truncate text-xs text-slate-500">{d.email}</p>
            </button>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Tip: open the driver and the parent in two browser tabs. Each tab keeps its own login and they update each other live.
        </p>
      </div>
    </AuthShell>
  )
}

export function AuthShell({ children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-accent-600 via-accent-700 to-accent2-600 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute -left-20 -top-20 h-72 w-72 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute right-16 top-24 h-24 w-24 rotate-12 rounded-3xl border-4 border-white/15" />
        <div className="float-y pointer-events-none absolute right-1/3 top-1/3 h-4 w-4 rounded-full bg-white/40" />

        <div className="relative flex flex-1 flex-col justify-between p-12">
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 -rotate-6 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-orange-500 text-2xl shadow-lg">🚌</div>
            <span className="text-xl font-extrabold">SafeRide</span>
          </div>
          <div>
            <h2 className="text-4xl font-extrabold leading-tight">Know where your child&apos;s bus is, every minute.</h2>
            <ul className="mt-8 grid gap-3">
              {[
                ['📍', 'Alerts at 2 km, 1.5 km or 1 km from home'],
                ['🏠', 'Instant notification when your child is dropped'],
                ['📅', 'Attendance calendar for every trip'],
                ['🛡️', 'Only parents approved by the school can sign in'],
              ].map(([icon, text]) => (
                <li key={text} className="flex items-center gap-3 rounded-xl bg-white/10 px-4 py-2.5 ring-1 ring-white/15 backdrop-blur-sm">
                  <span className="text-lg">{icon}</span>
                  <span className="text-sm text-white/90">{text}</span>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-sm text-white/60">© {new Date().getFullYear()} SafeRide</p>
        </div>
        <Scene2D variant="admin" className="relative block h-40 w-full" />
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Brand />
          </div>
          {children}
        </div>
      </div>
    </div>
  )
}
