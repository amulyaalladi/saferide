import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { ApiError, apiFetch, eventsUrl } from '../lib/api'
import { uid } from '../lib/utils'
import { pathLength, pointAlong } from '../lib/geo'

/** Default "near home" radius, used when a parent has not set preferences. */
export const NEAR_RADIUS_M = 1000
/** Distance alerts a parent can choose from, in meters. */
export const ALERT_DISTANCES = [2000, 1500, 1000]
export const DEFAULT_ALERT_PREFS = { distances: [NEAR_RADIUS_M], tripStarted: true }

/** A parent's alert preferences, filled in with defaults. */
export const getAlertPrefs = (user) => ({
  ...DEFAULT_ALERT_PREFS,
  ...user?.alertPrefs,
  distances: [...(user?.alertPrefs?.distances ?? DEFAULT_ALERT_PREFS.distances)].sort((a, b) => b - a),
})

/** Tracking older than this is considered offline. */
export const STALE_MS = 30000

const TOKEN_KEY = 'saferide-token'
const USER_KEY = 'saferide-session'
const AppContext = createContext(null)

const EMPTY_DB = { version: 1, school: { name: '', lat: 17.44, lng: 78.4 }, users: [], buses: [], students: [], attendance: {}, notifications: [], flags: {} }

export const busPath = (db, bus) => (bus ? [db.school, ...(bus.stops ?? [])] : [])

export const isLive = (t, now = Date.now()) => Boolean(t?.active && now - t.updatedAt < STALE_MS)

export function AppProvider({ children }) {
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY))
  const [sessionUserId, setSessionUserId] = useState(() => sessionStorage.getItem(USER_KEY))
  const [db, setDb] = useState(EMPTY_DB)
  const [tracking, setTracking] = useState({})
  const [ready, setReady] = useState(false)
  const [toasts, setToasts] = useState([])
  const [localTrips, setLocalTrips] = useState({}) // trips driven from this tab: busId -> settings
  const tokenRef = useRef(token)
  const dbRef = useRef(db)
  const engines = useRef({})
  tokenRef.current = token
  dbRef.current = db

  // ---------- toasts ----------
  const dismissToast = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), [])
  const toast = useCallback(
    (message, type = 'info', title) => {
      const id = uid('t')
      setToasts((t) => [...t.slice(-4), { id, message, type, title }])
      setTimeout(() => dismissToast(id), 7000)
    },
    [dismissToast],
  )

  // ---------- session ----------
  const stopAllEngines = useRef(() => {})

  const signOut = useCallback(
    (message) => {
      stopAllEngines.current()
      sessionStorage.removeItem(TOKEN_KEY)
      sessionStorage.removeItem(USER_KEY)
      setToken(null)
      setSessionUserId(null)
      setDb(EMPTY_DB)
      setTracking({})
      setReady(false)
      if (message) toast(message, 'error', 'Signed out')
    },
    [toast],
  )

  /** Authenticated request. A 401/revoked response signs the user out. */
  const api = useCallback(
    async (method, path, body) => {
      try {
        return await apiFetch(method, path, body, tokenRef.current)
      } catch (err) {
        if (err instanceof ApiError && tokenRef.current && (err.status === 401 || err.code === 'ACCESS_REVOKED')) {
          signOut(err.message)
        }
        throw err
      }
    },
    [signOut],
  )

  const applyState = useCallback((state) => {
    dbRef.current = state.db
    setDb(state.db)
    setTracking((t) => ({ ...t, ...state.tracking }))
    setReady(true)
  }, [])

  const refresh = useCallback(async () => {
    if (!tokenRef.current) return
    try {
      applyState(await api('GET', '/state'))
    } catch (err) {
      if (!(err instanceof ApiError)) toast(err.message, 'error', 'Connection problem')
    }
  }, [api, applyState, toast])

  // Load data on page refresh (token already in sessionStorage).
  useEffect(() => {
    if (token && !ready) refresh()
  }, [token, ready, refresh])

  // Live updates over Server-Sent Events.
  useEffect(() => {
    if (!token) return
    const es = new EventSource(eventsUrl(token))
    let timer = null
    const scheduleRefresh = () => {
      clearTimeout(timer)
      timer = setTimeout(refresh, 150) // coalesce bursts of changes
    }
    es.addEventListener('changed', scheduleRefresh)
    es.addEventListener('open', scheduleRefresh) // catch up after a reconnect
    es.addEventListener('tracking', (e) => {
      const { busId, tracking: t } = JSON.parse(e.data)
      // Ignore echoes for buses this tab is driving; it already updated locally.
      if (engines.current[busId] && t.active) return
      setTracking((prev) => ({ ...prev, [busId]: t }))
    })
    es.addEventListener('signed-out', () => signOut('Your access has changed. Please sign in again.'))
    // Close the stream when the page goes away; otherwise the browser can keep the socket
    // open and quickly run out of its ~6 connections per host.
    const close = () => es.close()
    window.addEventListener('pagehide', close)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pagehide', close)
      es.close()
    }
  }, [token, refresh, signOut])

  const currentUser = useMemo(() => (ready ? (db.users.find((u) => u.id === sessionUserId) ?? null) : null), [db.users, sessionUserId, ready])

  useEffect(() => {
    if (ready && token && !currentUser) signOut('Your session ended because your access changed.')
  }, [ready, token, currentUser, signOut])

  /** Run a write request, then reload state. Errors become { ok: false, error } (and a toast unless quiet). */
  const mutate = useCallback(
    async (method, path, body, { quiet = false } = {}) => {
      try {
        const data = await api(method, path, body)
        await refresh()
        return { ok: true, ...data }
      } catch (err) {
        if (!quiet) toast(err.message, 'error')
        return { ok: false, error: err.message }
      }
    },
    [api, refresh, toast],
  )

  // ---------- auth ----------
  const login = useCallback(
    async (email, password) => {
      try {
        const { token: t, user } = await apiFetch('POST', '/auth/login', { email, password })
        const state = await apiFetch('GET', '/state', undefined, t)
        sessionStorage.setItem(TOKEN_KEY, t)
        sessionStorage.setItem(USER_KEY, user.id)
        tokenRef.current = t
        setToken(t)
        setSessionUserId(user.id)
        applyState(state)
        return { ok: true, user }
      } catch (err) {
        return { ok: false, error: err.message }
      }
    },
    [applyState],
  )

  const logout = useCallback(() => signOut(), [signOut])

  const register = useCallback(async (form) => {
    try {
      await apiFetch('POST', '/auth/register', { name: form.name, email: form.email, phone: form.phone, password: form.password })
      return { ok: true }
    } catch (err) {
      return { ok: false, error: err.message }
    }
  }, [])

  // ---------- admin ----------
  const setUserStatus = useCallback((userId, status) => mutate('PATCH', `/users/${userId}/status`, { status }), [mutate])
  const addUser = useCallback((data) => mutate('POST', '/users', data, { quiet: true }), [mutate])
  const deleteUser = useCallback((userId) => mutate('DELETE', `/users/${userId}`), [mutate])
  const assignDriver = useCallback((busId, driverId) => mutate('PUT', `/buses/${busId}/driver`, { driverId: driverId || null }), [mutate])
  const addBus = useCallback((bus) => mutate('POST', '/buses', bus), [mutate])
  const deleteBus = useCallback((busId) => mutate('DELETE', `/buses/${busId}`), [mutate])
  const resetDemo = useCallback(() => {
    stopAllEngines.current()
    return mutate('POST', '/admin/reset-demo')
  }, [mutate])

  // ---------- buses & students (driver/admin) ----------
  const updateBus = useCallback(
    async (busId, patch) => {
      const { stops, ...rest } = patch
      if (stops) {
        const res = await mutate('PUT', `/buses/${busId}/stops`, { stops })
        if (!res.ok || !Object.keys(rest).length) return res
      }
      return mutate('PATCH', `/buses/${busId}`, rest)
    },
    [mutate],
  )
  const addBusImages = useCallback((busId, images) => mutate('POST', `/buses/${busId}/images`, { images }), [mutate])
  const removeBusImage = useCallback((busId, index) => mutate('DELETE', `/buses/${busId}/images/${index}`), [mutate])

  const saveStudent = useCallback(
    (data) => {
      const body = {
        name: data.name,
        grade: data.grade,
        rollNo: data.rollNo,
        parentName: data.parentName,
        parentEmail: data.parentEmail,
        parentPhone: data.parentPhone,
        home: data.home,
        photo: data.photo,
      }
      // Only admins may move a student between buses; the server enforces this too.
      const isAdmin = dbRef.current.users.find((u) => u.id === sessionUserId)?.role === 'admin'
      if (isAdmin) body.busId = data.busId ?? null
      return data.id ? mutate('PATCH', `/students/${data.id}`, body, { quiet: true }) : mutate('POST', '/students', { ...body, busId: data.busId }, { quiet: true })
    },
    [mutate, sessionUserId],
  )
  const importStudents = useCallback((rows) => mutate('POST', '/students/import', { rows, busId: rows[0]?.busId }), [mutate])
  const removeStudent = useCallback((studentId) => mutate('DELETE', `/students/${studentId}`), [mutate])
  const updateStudent = useCallback((studentId, patch) => mutate('PATCH', `/students/${studentId}`, patch), [mutate])

  // ---------- attendance ----------
  const markAttendance = useCallback((studentId, status) => mutate('POST', `/students/${studentId}/attendance`, { status: status ?? null }), [mutate])
  const markAllBoarded = useCallback((busId) => mutate('POST', `/buses/${busId}/attendance/board-all`), [mutate])
  const resetToday = useCallback((busId) => mutate('DELETE', `/buses/${busId}/attendance/today`), [mutate])

  // ---------- parent ----------
  const markNotificationsRead = useCallback((_userId, ids) => mutate('POST', '/notifications/read', ids ? { ids } : {}), [mutate])
  const updateAlertPrefs = useCallback((prefs) => mutate('PUT', '/me/alert-prefs', prefs), [mutate])
  const setStudentHome = useCallback((studentId, home) => mutate('PUT', `/students/${studentId}/home`, home), [mutate])

  // ---------- trip engine (runs in the driver's tab; alerts are computed on the server) ----------
  const setLocalTracking = useCallback((busId, patch) => {
    setTracking((t) => ({ ...t, [busId]: { ...t[busId], ...patch, updatedAt: Date.now() } }))
  }, [])

  const stopEngine = useCallback((busId) => {
    const eng = engines.current[busId]
    if (!eng) return
    if (eng.timer) clearInterval(eng.timer)
    if (eng.watchId != null) navigator.geolocation.clearWatch(eng.watchId)
    delete engines.current[busId]
    setLocalTrips((t) => {
      const next = { ...t }
      delete next[busId]
      return next
    })
  }, [])
  stopAllEngines.current = () => Object.keys(engines.current).forEach(stopEngine)

  const stopTrip = useCallback(
    async (busId, reason = 'stopped') => {
      stopEngine(busId)
      setLocalTracking(busId, { active: false })
      return mutate('POST', `/buses/${busId}/trip/stop`, { reason })
    },
    [stopEngine, setLocalTracking, mutate],
  )

  const startTrip = useCallback(
    async (busId, { mode = 'simulate', speedKmh = 30, timeScale = 8, autoDrop = true } = {}) => {
      const bus = dbRef.current.buses.find((b) => b.id === busId)
      if (!bus) return { ok: false, error: 'Bus not found.' }
      const path = busPath(dbRef.current, bus)
      if (mode === 'simulate' && path.length < 2) return { ok: false, error: 'Add at least one stop to the route first.' }
      if (mode === 'gps' && !navigator.geolocation) return { ok: false, error: 'This device does not support GPS location.' }

      const res = await mutate('POST', `/buses/${busId}/trip/start`, { mode, autoDrop }, { quiet: true })
      if (!res.ok) return res

      stopEngine(busId)
      const eng = { mode, lastErrorAt: 0 }
      engines.current[busId] = eng
      const startedAt = Date.now()

      const send = async (p) => {
        setLocalTracking(busId, { ...p, active: true, mode, startedAt })
        try {
          const out = await api('POST', `/buses/${busId}/trip/position`, p)
          if (out.active === false && engines.current[busId] === eng) {
            stopEngine(busId)
            toast('The trip was stopped on the server.', 'info')
          }
        } catch (err) {
          if (Date.now() - eng.lastErrorAt > 15000) {
            eng.lastErrorAt = Date.now()
            toast(`Could not send bus location: ${err.message}`, 'error')
          }
        }
      }

      if (mode === 'simulate') {
        const total = pathLength(path)
        let traveled = 0
        const tick = async () => {
          traveled = Math.min(total, traveled + ((speedKmh * 1000) / 3600) * timeScale)
          const p = pointAlong(path, traveled)
          const done = traveled >= total
          if (done) clearInterval(eng.timer)
          await send({ lat: p.lat, lng: p.lng, speedKmh, progress: traveled / total })
          if (done && engines.current[busId] === eng) {
            await stopTrip(busId, 'completed')
            toast(`Bus ${bus.number} reached the last stop.`, 'success', 'Trip completed')
          }
        }
        tick()
        eng.timer = setInterval(tick, 1000)
      } else {
        eng.watchId = navigator.geolocation.watchPosition(
          (pos) =>
            send({
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              speedKmh: pos.coords.speed != null ? Math.round(pos.coords.speed * 3.6) : null,
              accuracy: pos.coords.accuracy,
            }),
          (err) => toast(`GPS error: ${err.message}`, 'error', 'Location'),
          { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 },
        )
      }
      setLocalTrips((t) => ({ ...t, [busId]: { mode, speedKmh, timeScale, autoDrop } }))
      return { ok: true }
    },
    [mutate, api, stopEngine, stopTrip, setLocalTracking, toast],
  )

  // Tell the server the bus went offline if the driver closes the tab mid-trip.
  useEffect(() => {
    const onUnload = () => {
      for (const busId of Object.keys(engines.current)) {
        fetch(`/api/buses/${busId}/trip/stop`, {
          method: 'POST',
          keepalive: true,
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenRef.current}` },
          body: JSON.stringify({ reason: 'stopped' }),
        })
      }
    }
    window.addEventListener('beforeunload', onUnload)
    return () => window.removeEventListener('beforeunload', onUnload)
  }, [])

  const value = {
    db,
    tracking,
    currentUser,
    booting: Boolean(token) && !ready,
    toasts,
    toast,
    dismissToast,
    localTrips,
    login,
    logout,
    register,
    setUserStatus,
    addUser,
    deleteUser,
    assignDriver,
    addBus,
    deleteBus,
    resetDemo,
    updateBus,
    addBusImages,
    removeBusImage,
    saveStudent,
    importStudents,
    removeStudent,
    updateStudent,
    markAttendance,
    markAllBoarded,
    resetToday,
    markNotificationsRead,
    updateAlertPrefs,
    setStudentHome,
    startTrip,
    stopTrip,
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>')
  return ctx
}

/** Re-render every `ms` so "x seconds ago" and live/offline badges stay current. */
// eslint-disable-next-line react-refresh/only-export-components
export function useNow(ms = 5000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(id)
  }, [ms])
  return now
}
