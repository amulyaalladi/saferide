import { useEffect, useRef, useState } from 'react'
import { busPath, useApp } from '../store/AppContext'
import BusMap from './BusMap'
import { Button, Card, Empty, Input } from './ui'
import { formatDistance, pathLength } from '../lib/geo'
import { compressImage, uid } from '../lib/utils'

const MAX_IMAGES = 12

/** Bus details, photo gallery and route-stop editor. Used by drivers and admins. */
export default function BusEditor({ bus }) {
  return (
    <div className="space-y-6">
      <DetailsForm bus={bus} />
      <Gallery bus={bus} />
      <RouteEditor bus={bus} />
    </div>
  )
}

function DetailsForm({ bus }) {
  const { updateBus, toast } = useApp()
  const toForm = (b) => ({ number: b.number, model: b.model ?? '', capacity: b.capacity ?? '', routeName: b.routeName ?? '', color: b.color ?? '#f59e0b', insuranceExpiry: b.insuranceExpiry ?? '', fitnessExpiry: b.fitnessExpiry ?? '' })
  const [form, setForm] = useState(() => toForm(bus))
  useEffect(() => setForm(toForm(bus)), [bus.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const save = async (e) => {
    e.preventDefault()
    if (!form.number.trim()) return toast('Bus number is required.', 'error')
    const res = await updateBus(bus.id, { ...form, number: form.number.trim().toUpperCase(), capacity: Number(form.capacity) || 0 })
    if (res.ok) toast('Bus details saved.', 'success')
  }

  return (
    <Card title="Bus details">
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Input label="Registration number" required value={form.number} onChange={set('number')} />
        <Input label="Make / model" value={form.model} onChange={set('model')} />
        <Input label="Seating capacity" type="number" min="1" value={form.capacity} onChange={set('capacity')} />
        <Input label="Route name" value={form.routeName} onChange={set('routeName')} />
        <Input label="Insurance valid till" type="date" value={form.insuranceExpiry} onChange={set('insuranceExpiry')} />
        <Input label="Fitness certificate till" type="date" value={form.fitnessExpiry} onChange={set('fitnessExpiry')} />
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Route colour</span>
          <input type="color" value={form.color} onChange={set('color')} className="h-10 w-20 cursor-pointer rounded-lg border border-slate-300" />
        </label>
        <div className="flex items-end sm:col-span-2 lg:col-span-2 lg:justify-end">
          <Button type="submit">Save details</Button>
        </div>
      </form>
    </Card>
  )
}

function Gallery({ bus }) {
  const { addBusImages, removeBusImage, toast } = useApp()
  const inputRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const images = bus.images ?? []

  const handleFiles = async (fileList) => {
    const files = [...fileList].slice(0, MAX_IMAGES - images.length)
    if (!files.length) return toast(`You can store up to ${MAX_IMAGES} photos.`, 'error')
    setBusy(true)
    const results = await Promise.allSettled(files.map((f) => compressImage(f)))
    const ok = results.filter((r) => r.status === 'fulfilled').map((r) => r.value)
    results.filter((r) => r.status === 'rejected').forEach((r) => toast(r.reason.message, 'error'))
    const saved = ok.length && (await addBusImages(bus.id, ok)).ok
    setBusy(false)
    if (saved) toast(`${ok.length} photo${ok.length > 1 ? 's' : ''} uploaded.`, 'success')
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <Card title="Bus photos" subtitle={`${images.length}/${MAX_IMAGES} · Parents see these on their dashboard`}>
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          handleFiles(e.dataTransfer.files)
        }}
        className={`grid grid-cols-2 gap-3 rounded-xl p-1 sm:grid-cols-4 lg:grid-cols-6 ${dragging ? 'bg-accent-50 ring-2 ring-accent-300' : ''}`}
      >
        {images.map((src, i) => (
          <div key={i} className="group relative aspect-square overflow-hidden rounded-xl ring-1 ring-slate-200">
            <img src={src} alt={`Bus photo ${i + 1}`} className="h-full w-full object-cover" />
            <button
              onClick={() => removeBusImage(bus.id, i)}
              className="absolute right-1.5 top-1.5 rounded-full bg-white/90 px-2 py-0.5 text-xs font-semibold text-rose-600 opacity-0 shadow transition group-hover:opacity-100 focus:opacity-100"
            >
              Remove
            </button>
          </div>
        ))}
        {images.length < MAX_IMAGES && (
          <button
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="flex aspect-square flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 text-slate-500 transition hover:border-accent-400 hover:text-accent-600"
          >
            <span className="text-3xl">{busy ? '⏳' : '📷'}</span>
            <span className="mt-1 text-xs font-medium">{busy ? 'Uploading…' : 'Add photos'}</span>
            <span className="text-[10px] text-slate-400">or drag & drop</span>
          </button>
        )}
      </div>
      <input ref={inputRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => handleFiles(e.target.files)} />
    </Card>
  )
}

function RouteEditor({ bus }) {
  const { db, updateBus } = useApp()
  const stops = bus.stops ?? []
  const path = busPath(db, bus)

  const save = (next) => updateBus(bus.id, { stops: next })
  const add = (p) => save([...stops, { id: uid('st'), name: `Stop ${stops.length + 1}`, ...p }])
  const rename = (id, name) => save(stops.map((s) => (s.id === id ? { ...s, name } : s)))
  const remove = (id) => save(stops.filter((s) => s.id !== id))
  const move = (i, dir) => {
    const next = [...stops]
    const j = i + dir
    if (j < 0 || j >= next.length) return
    ;[next[i], next[j]] = [next[j], next[i]]
    save(next)
  }

  return (
    <Card title="Route stops" subtitle={`Trip starts at ${db.school.name}. Click the map to add a stop. Total ≈ ${formatDistance(pathLength(path))}`}>
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <BusMap school={db.school} routes={[{ id: bus.id, points: path, color: bus.color }]} stops={stops} onMapClick={add} className="h-96" />
        <div>
          {stops.length === 0 ? (
            <Empty icon="📍" title="No stops yet" text="Click on the map to add the first stop." />
          ) : (
            <ol className="max-h-96 space-y-2 overflow-y-auto pr-1">
              {stops.map((s, i) => (
                <li key={s.id} className="flex items-center gap-2 rounded-lg bg-slate-50 p-2 ring-1 ring-slate-200">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-500 text-xs font-bold text-white">{i + 1}</span>
                  <input
                    defaultValue={s.name}
                    onBlur={(e) => e.target.value.trim() && e.target.value !== s.name && rename(s.id, e.target.value.trim())}
                    className="min-w-0 flex-1 rounded border-0 bg-transparent px-1 py-0.5 text-sm focus:bg-white focus:ring-1 focus:ring-accent-400"
                    aria-label={`Stop ${i + 1} name`}
                  />
                  <button className="px-1 text-slate-400 hover:text-slate-700 disabled:opacity-30" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">
                    ↑
                  </button>
                  <button className="px-1 text-slate-400 hover:text-slate-700 disabled:opacity-30" onClick={() => move(i, 1)} disabled={i === stops.length - 1} aria-label="Move down">
                    ↓
                  </button>
                  <button className="px-1 text-rose-400 hover:text-rose-600" onClick={() => remove(s.id)} aria-label="Remove stop">
                    ✕
                  </button>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </Card>
  )
}
