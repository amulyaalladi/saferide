import { useState } from 'react'
import BusMap from './BusMap'
import { Button, Input } from './ui'
import { isValidCoord } from '../lib/geo'

/** Click on the map (or use device GPS) to choose a location. */
export default function LocationPicker({ value, onChange, school, stops = [], route, height = 'h-72' }) {
  const [locating, setLocating] = useState(false)
  const [error, setError] = useState('')

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported on this device.')
      return
    }
    setLocating(true)
    setError('')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        onChange({ ...value, lat: +pos.coords.latitude.toFixed(6), lng: +pos.coords.longitude.toFixed(6) })
      },
      (err) => {
        setLocating(false)
        setError(err.message)
      },
      { enableHighAccuracy: true, timeout: 15000 },
    )
  }

  const setCoord = (key, raw) => {
    const num = parseFloat(raw)
    onChange({ ...value, [key]: Number.isNaN(num) ? '' : num })
  }

  const hasPin = value && isValidCoord(value.lat, value.lng)

  return (
    <div className="space-y-3">
      <BusMap
        school={school}
        stops={stops}
        routes={route ? [route] : []}
        pin={hasPin ? value : null}
        onMapClick={(p) => onChange({ ...value, ...p })}
        className={height}
      />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Input label="Latitude" type="number" step="any" value={value?.lat ?? ''} onChange={(e) => setCoord('lat', e.target.value)} />
        <Input label="Longitude" type="number" step="any" value={value?.lng ?? ''} onChange={(e) => setCoord('lng', e.target.value)} />
        <Button variant="secondary" onClick={useMyLocation} disabled={locating} className="col-span-2 sm:col-span-1">
          {locating ? 'Locating…' : '📍 Use my location'}
        </Button>
      </div>
      <p className="text-xs text-slate-500">Tip: click anywhere on the map to drop the pin.</p>
      {error && <p className="text-xs text-rose-600">{error}</p>}
    </div>
  )
}
