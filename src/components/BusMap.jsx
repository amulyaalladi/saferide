import { Fragment, useEffect, useMemo, useRef } from 'react'
import { Circle, MapContainer, Marker, Polyline, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import { escapeHtml } from '../lib/utils'
import { cx } from './ui'

const busIcon = (label, active) =>
  L.divIcon({
    className: '',
    html: `<div class="map-marker bus-marker ${active ? 'bus-marker--active' : ''}">🚌<span class="bus-marker__label">${escapeHtml(label)}</span></div>`,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
    popupAnchor: [0, -20],
  })

const homeIcon = L.divIcon({ className: '', html: '<div class="map-marker home-marker">🏠</div>', iconSize: [32, 32], iconAnchor: [16, 16] })
const schoolIcon = L.divIcon({ className: '', html: '<div class="map-marker school-marker">🏫</div>', iconSize: [34, 34], iconAnchor: [17, 17] })
const stopIcon = L.divIcon({ className: '', html: '<div class="map-marker waypoint-marker"></div>', iconSize: [14, 14], iconAnchor: [7, 7] })
const pinIcon = L.divIcon({ className: '', html: '<div class="map-marker home-marker" style="background:#e11d48">📍</div>', iconSize: [32, 32], iconAnchor: [16, 16] })

function FitBounds({ points }) {
  const map = useMap()
  const done = useRef(false)
  useEffect(() => {
    if (done.current || !points.length) return
    done.current = true
    // No animation: an animation still running when the map unmounts makes Leaflet throw.
    if (points.length === 1) map.setView([points[0].lat, points[0].lng], 15, { animate: false })
    else map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng])), { padding: [40, 40], maxZoom: 16, animate: false })
  }, [map, points])
  return null
}

function Follow({ position }) {
  const map = useMap()
  useEffect(() => {
    if (position) map.panTo([position.lat, position.lng], { animate: true })
  }, [map, position?.lat, position?.lng]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => map.stop(), [map]) // cancel an in-flight pan on unmount
  return null
}

function ClickHandler({ onClick }) {
  useMapEvents({ click: (e) => onClick?.({ lat: +e.latlng.lat.toFixed(6), lng: +e.latlng.lng.toFixed(6) }) })
  return null
}

/**
 * Generic map.
 * buses:  [{ id, label, lat, lng, active, popup }]
 * routes: [{ id, points: [{lat,lng}], color }]
 * homes:  [{ id, label, lat, lng, radius? }]
 * stops:  [{ id, name, lat, lng }]
 */
export default function BusMap({ school, buses = [], routes = [], homes = [], stops = [], pin, follow, onMapClick, className, children }) {
  const fitPoints = useMemo(() => {
    const pts = [...routes.flatMap((r) => r.points), ...homes, ...buses.filter((b) => b.lat != null)]
    if (school) pts.push(school)
    if (pin) pts.push(pin)
    return pts
    // Fit once on first meaningful data only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routes.length, homes.length, school?.lat])

  const center = school ?? { lat: 17.44, lng: 78.4 }
  const followed = follow ? buses.find((b) => b.id === follow && b.lat != null) : null

  return (
    <MapContainer center={[center.lat, center.lng]} zoom={13} scrollWheelZoom className={cx('z-0 h-80 w-full rounded-xl', className)}>
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <FitBounds points={fitPoints} />
      {followed && <Follow position={followed} />}
      {onMapClick && <ClickHandler onClick={onMapClick} />}

      {routes.map((r) => (
        <Polyline key={r.id} positions={r.points.map((p) => [p.lat, p.lng])} pathOptions={{ color: r.color ?? '#6366f1', weight: 5, opacity: 0.7, dashArray: r.dashed ? '8 8' : undefined }} />
      ))}

      {stops.map((s, i) => (
        <Marker key={s.id ?? i} position={[s.lat, s.lng]} icon={stopIcon}>
          <Popup>
            <strong>Stop {i + 1}</strong>
            <br />
            {s.name}
          </Popup>
        </Marker>
      ))}

      {school && (
        <Marker position={[school.lat, school.lng]} icon={schoolIcon}>
          <Popup>{school.name}</Popup>
        </Marker>
      )}

      {homes.map((h) => (
        <Fragment key={h.id}>
          {(h.radii ?? (h.radius ? [h.radius] : [])).map((r) => (
            <Circle key={r} center={[h.lat, h.lng]} radius={r} pathOptions={{ color: '#4f46e5', weight: 1, fillOpacity: 0.05, dashArray: '4 6' }} />
          ))}
          <Marker position={[h.lat, h.lng]} icon={homeIcon}>
            <Popup>{h.label}</Popup>
          </Marker>
        </Fragment>
      ))}

      {pin && <Marker position={[pin.lat, pin.lng]} icon={pinIcon} />}

      {buses
        .filter((b) => b.lat != null)
        .map((b) => (
          <Marker key={b.id} position={[b.lat, b.lng]} icon={busIcon(b.label, b.active)} zIndexOffset={1000}>
            {b.popup && <Popup>{b.popup}</Popup>}
          </Marker>
        ))}
      {children}
    </MapContainer>
  )
}
