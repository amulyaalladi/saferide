import { useRef, useState } from 'react'
import { busPath, useApp } from '../store/AppContext'
import LocationPicker from './LocationPicker'
import { Avatar, Button, Input, Modal, Select } from './ui'
import { isValidCoord } from '../lib/geo'
import { compressImage, isEmail } from '../lib/utils'

const EMPTY = { name: '', grade: '', rollNo: '', parentName: '', parentEmail: '', parentPhone: '', photo: null, home: { address: '', lat: '', lng: '' } }

/** Add / edit a student. `busLocked` hides the bus selector (drivers can only add to their own bus). */
export default function StudentForm({ open, onClose, student, busId, busLocked }) {
  const { db, saveStudent, toast } = useApp()
  const [form, setForm] = useState(() => (student ? { ...EMPTY, ...student, home: { ...EMPTY.home, ...student.home } } : { ...EMPTY, busId }))
  const [error, setError] = useState('')
  const photoRef = useRef(null)
  const bus = db.buses.find((b) => b.id === form.busId)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const pickPhoto = async (file) => {
    if (!file) return
    try {
      const photo = await compressImage(file, 320, 0.8)
      setForm((f) => ({ ...f, photo }))
    } catch (e) {
      toast(e.message, 'error')
    }
  }

  const fillFromStop = (stopId) => {
    const s = bus?.stops.find((x) => x.id === stopId)
    if (s) setForm((f) => ({ ...f, home: { address: f.home.address || `Near ${s.name}`, lat: s.lat, lng: s.lng } }))
  }

  const submit = async () => {
    if (!form.name.trim()) return setError('Student name is required.')
    if (form.parentEmail && !isEmail(form.parentEmail)) return setError('Parent email looks invalid.')
    const home = isValidCoord(form.home.lat, form.home.lng) ? form.home : null
    if (!home) return setError('Pick the home / drop location on the map. It is needed for the 1 km alert.')
    const res = await saveStudent({ ...form, name: form.name.trim(), home })
    if (!res.ok) return setError(res.error)
    toast(student ? 'Student updated.' : 'Student added.', 'success')
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={student ? 'Edit student' : 'Add student'}
      size="xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit}>{student ? 'Save changes' : 'Add student'}</Button>
        </>
      }
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <Avatar name={form.name || '?'} src={form.photo} size="lg" />
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => photoRef.current?.click()}>
                📷 {form.photo ? 'Change photo' : 'Upload photo'}
              </Button>
              {form.photo && (
                <Button size="sm" variant="ghost" onClick={() => setForm((f) => ({ ...f, photo: null }))}>
                  Remove
                </Button>
              )}
            </div>
            <input ref={photoRef} type="file" accept="image/*" className="hidden" onChange={(e) => pickPhoto(e.target.files[0])} />
          </div>
          <Input label="Student name *" value={form.name} onChange={set('name')} />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Class / section" placeholder="e.g. 4-B" value={form.grade} onChange={set('grade')} />
            <Input label="Roll / admission no." value={form.rollNo} onChange={set('rollNo')} />
          </div>
          {!busLocked && (
            <Select label="Bus" value={form.busId ?? ''} onChange={(e) => setForm((f) => ({ ...f, busId: e.target.value || null }))}>
              <option value="">— Not assigned —</option>
              {db.buses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.number} · {b.routeName}
                </option>
              ))}
            </Select>
          )}
          <fieldset className="space-y-4 rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
            <legend className="px-1 text-sm font-semibold text-slate-700">Parent / guardian</legend>
            <Input label="Name" value={form.parentName} onChange={set('parentName')} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Email" type="email" value={form.parentEmail} onChange={set('parentEmail')} hint="Links the student when the parent's account is approved." />
              <Input label="Phone" type="tel" value={form.parentPhone} onChange={set('parentPhone')} />
            </div>
          </fieldset>
        </div>

        <div className="space-y-3">
          <Input label="Home address" value={form.home.address} onChange={(e) => setForm((f) => ({ ...f, home: { ...f.home, address: e.target.value } }))} />
          {bus?.stops?.length > 0 && (
            <Select label="Quick fill from a route stop" value="" onChange={(e) => fillFromStop(e.target.value)}>
              <option value="">Choose a stop…</option>
              {bus.stops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          )}
          <LocationPicker
            value={form.home}
            onChange={(home) => setForm((f) => ({ ...f, home }))}
            school={db.school}
            stops={bus?.stops ?? []}
            route={bus ? { id: bus.id, points: busPath(db, bus), color: bus.color } : null}
            height="h-64"
          />
        </div>
      </div>
      {error && <p className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    </Modal>
  )
}
