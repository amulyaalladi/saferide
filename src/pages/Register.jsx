import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../store/AppContext'
import { AuthShell } from './Login'
import { Button, Input } from '../components/ui'
import { isEmail } from '../lib/utils'

export default function Register() {
  const { register } = useApp()
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '' })
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    if (!form.name.trim()) return setError('Please enter your name.')
    if (!isEmail(form.email)) return setError('Please enter a valid email.')
    if (form.password.length < 6) return setError('Password must be at least 6 characters.')
    if (form.password !== form.confirm) return setError('Passwords do not match.')
    const res = await register(form)
    if (!res.ok) return setError(res.error)
    setDone(true)
  }

  if (done)
    return (
      <AuthShell>
        <div className="text-center">
          <div className="text-5xl">⏳</div>
          <h1 className="mt-4 text-2xl font-bold">Request sent</h1>
          <p className="mt-2 text-sm text-slate-500">
            The school admin will review your request. Use the same email that you gave the school so your child is linked automatically. You can sign in once
            you&apos;re approved.
          </p>
          <Link to="/login" className="mt-6 inline-block font-semibold text-accent-600 hover:underline">
            Back to sign in
          </Link>
        </div>
      </AuthShell>
    )

  return (
    <AuthShell>
      <h1 className="text-2xl font-bold">Request parent access</h1>
      <p className="mt-1 text-sm text-slate-500">The school admin approves every parent before they can track a bus.</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <Input label="Full name" required value={form.name} onChange={set('name')} />
        <Input label="Email" type="email" required value={form.email} onChange={set('email')} hint="Use the email registered with the school." />
        <Input label="Phone" type="tel" value={form.phone} onChange={set('phone')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Password" type="password" required value={form.password} onChange={set('password')} />
          <Input label="Confirm password" type="password" required value={form.confirm} onChange={set('confirm')} />
        </div>
        {error && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
        <Button type="submit" className="w-full" size="lg">
          Send request
        </Button>
      </form>
      <p className="mt-4 text-center text-sm text-slate-500">
        Already approved?{' '}
        <Link to="/login" className="font-semibold text-accent-600 hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  )
}
