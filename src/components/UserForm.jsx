import { useState } from 'react'
import { useApp } from '../store/AppContext'
import { Button, Input, Modal, Select } from './ui'
import { isEmail } from '../lib/utils'

/** Admin form to create a driver or an already-approved parent. */
export default function UserForm({ open, onClose, role }) {
  const { db, addUser, toast } = useApp()
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', licenseNo: '', busId: '' })
  const [error, setError] = useState('')
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async () => {
    if (!form.name.trim()) return setError('Name is required.')
    if (!isEmail(form.email)) return setError('Enter a valid email.')
    if (form.password.length < 6) return setError('Password must be at least 6 characters.')
    const res = await addUser({ ...form, role })
    if (!res.ok) return setError(res.error)
    toast(`${role === 'driver' ? 'Driver' : 'Parent'} ${form.name} added.`, 'success')
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={role === 'driver' ? 'Add driver' : 'Add parent'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit}>Create account</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Input label="Full name" value={form.name} onChange={set('name')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Email (login)" type="email" value={form.email} onChange={set('email')} />
          <Input label="Phone" type="tel" value={form.phone} onChange={set('phone')} />
        </div>
        <Input label="Temporary password" type="text" value={form.password} onChange={set('password')} hint="Share this with the user securely." />
        {role === 'driver' && (
          <>
            <Input label="Driving licence no." value={form.licenseNo} onChange={set('licenseNo')} />
            <Select label="Assign bus" value={form.busId} onChange={set('busId')}>
              <option value="">— Assign later —</option>
              {db.buses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.number} {b.driverId ? '(replaces current driver)' : ''}
                </option>
              ))}
            </Select>
          </>
        )}
        {role === 'parent' && <p className="text-xs text-slate-500">Students whose parent email matches will be linked automatically.</p>}
        {error && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      </div>
    </Modal>
  )
}
