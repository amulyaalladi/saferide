import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { busPath } from '../store/AppContext'
import { formatDistance, haversine, pathLength, projectOnPath } from '../lib/geo'
import { Badge, Empty, cx } from './ui'

/** Homes closer than this are shown as one station (siblings, same building). */
const MERGE_RADIUS_M = 80
/** Bus counts as "at" a station inside this window along the route. */
const AT_STATION_M = 60

/**
 * Metro-train style diagram of the drop-off stations on a bus route.
 * Stations are students' drop locations ordered by where they sit along the route,
 * and the bus slides down the line as the trip progresses.
 */
export default function MetroLine({ db, bus, students, tracking, live, day, onDrop }) {
  const path = useMemo(() => busPath(db, bus), [db, bus])
  const total = useMemo(() => pathLength(path), [path])

  const { stations, unplaced } = useMemo(() => {
    const placed = students
      .filter((s) => s.home)
      .map((s) => ({ s, along: projectOnPath(path, s.home).along }))
      .sort((a, b) => a.along - b.along)
    const list = []
    for (const p of placed) {
      const last = list[list.length - 1]
      if (last && haversine(last.home, p.s.home) <= MERGE_RADIUS_M) last.students.push(p.s)
      else list.push({ id: p.s.id, along: p.along, home: p.s.home, students: [p.s] })
    }
    return { stations: list, unplaced: students.filter((s) => !s.home) }
  }, [students, path])

  // Where the bus is along the route, in meters from school.
  const busAlong = !live ? null : tracking.progress != null ? tracking.progress * total : projectOnPath(path, tracking).along

  const rows = [{ id: 'school', along: 0, school: true }, ...stations]
  const nextIdx = busAlong == null ? -1 : rows.findIndex((r) => !r.school && r.along > busAlong + AT_STATION_M)

  // Measure row centers so the line and bus line up with stations of any height.
  const rowRefs = useRef([])
  const [centers, setCenters] = useState([])
  useLayoutEffect(() => {
    const next = rowRefs.current.slice(0, rows.length).map((el) => (el ? el.offsetTop + 28 : 0))
    if (next.join() !== centers.join()) setCenters(next)
  })

  // Bus y-position: interpolate between the two stations it is travelling between.
  let busY = null
  if (busAlong != null && centers.length === rows.length) {
    let i = rows.length - 1
    for (let k = 0; k < rows.length - 1; k++) {
      if (busAlong < rows[k + 1].along) {
        i = k
        break
      }
    }
    if (i === rows.length - 1) busY = centers[i]
    else {
      const span = rows[i + 1].along - rows[i].along || 1
      const frac = Math.min(1, Math.max(0, (busAlong - rows[i].along) / span))
      busY = centers[i] + frac * (centers[i + 1] - centers[i])
    }
  }

  if (!stations.length && !unplaced.length) return <Empty icon="🚉" title="No drop stations yet" text="Add students with a home location to see the drop line." />

  const lineTop = centers[0] ?? 0
  const lineBottom = centers[centers.length - 1] ?? 0
  const color = bus.color || '#6366f1'

  return (
    <div>
      <div className="relative max-h-[34rem] overflow-y-auto pr-1">
        {/* Track */}
        <div className="absolute left-[27px] w-1.5 -translate-x-1/2 rounded-full bg-slate-200" style={{ top: lineTop, height: Math.max(0, lineBottom - lineTop) }} />
        {/* Travelled part */}
        {busY != null && <div className="absolute left-[27px] w-1.5 -translate-x-1/2 rounded-full transition-all duration-1000 ease-linear" style={{ top: lineTop, height: Math.max(0, busY - lineTop), background: color }} />}
        {/* Train */}
        {busY != null && (
          <div className="absolute left-[27px] z-10 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-lg shadow-lg ring-4 ring-white transition-all duration-1000 ease-linear" style={{ top: busY, background: color }} title="Bus position">
            🚌
          </div>
        )}

        <ol>
          {rows.map((r, i) => {
            const state = stationState(r, i, nextIdx, busAlong, day)
            return (
              <li key={r.id} ref={(el) => (rowRefs.current[i] = el)} className="relative flex gap-4 pb-5">
                <div className="flex w-14 shrink-0 justify-center pt-4">
                  <span className={cx('relative z-[1] h-6 w-6 rounded-full border-4 bg-white', DOT[state])} style={state === 'passed' || state === 'done' ? { borderColor: color } : undefined}>
                    {state === 'done' && <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold" style={{ color }}>✓</span>}
                  </span>
                </div>
                <div className={cx('min-w-0 flex-1 rounded-xl p-3 ring-1', state === 'next' ? 'bg-amber-50 ring-amber-300' : 'bg-white ring-slate-200')}>
                  {r.school ? (
                    <>
                      <p className="font-semibold">🏫 {db.school.name}</p>
                      <p className="text-xs text-slate-500">Start · {stations.length} drop stations · {formatDistance(total)} route</p>
                    </>
                  ) : (
                    <Station r={r} index={i} state={state} busAlong={busAlong} day={day} onDrop={onDrop} />
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      </div>

      {unplaced.length > 0 && (
        <p className="mt-2 text-xs text-amber-700">
          No drop location set for: {unplaced.map((s) => s.name).join(', ')}. Add one on the Students page.
        </p>
      )}
    </div>
  )
}

const DOT = {
  school: 'border-emerald-500',
  done: '',
  passed: '',
  pending: 'border-amber-500',
  next: 'border-amber-500 animate-pulse',
  upcoming: 'border-slate-300',
}

function stationState(r, i, nextIdx, busAlong, day) {
  if (r.school) return 'school'
  const allHandled = r.students.every((s) => day[s.id]?.droppedAt || day[s.id]?.status === 'absent')
  if (allHandled) return 'done'
  if (i === nextIdx) return 'next'
  if (busAlong != null && r.along <= busAlong + AT_STATION_M) return 'pending' // bus is here / passed but not everyone dropped
  return 'upcoming'
}

function Station({ r, index, state, busAlong, day, onDrop }) {
  const remaining = busAlong != null ? r.along - busAlong : null
  const title = r.home.address || `Drop ${index}`
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 truncate font-semibold">
          <span className="mr-1 text-slate-400">{index}.</span>
          {title}
        </p>
        {state === 'next' && <Badge color="amber">Next · {formatDistance(Math.max(0, remaining))}</Badge>}
        {state === 'pending' && <Badge color="amber">At stop – confirm drop</Badge>}
        {state === 'done' && <Badge color="green">Completed</Badge>}
        {state === 'upcoming' && remaining != null && <span className="text-xs text-slate-500">{formatDistance(remaining)} ahead</span>}
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {r.students.map((s) => {
          const rec = day[s.id]
          const onBoard = rec?.status === 'present' && !rec.droppedAt
          return (
            <span key={s.id} className={cx('inline-flex items-center gap-1.5 rounded-full py-0.5 pl-2.5 text-xs font-medium', onBoard ? 'bg-sky-50 pr-0.5 text-sky-800' : 'pr-2.5', rec?.droppedAt && 'bg-emerald-50 text-emerald-700', rec?.status === 'absent' && 'bg-rose-50 text-rose-700 line-through', !rec && 'bg-slate-100 text-slate-600')}>
              {s.name}
              {onBoard && (
                <button onClick={() => onDrop(s.id)} className="rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-emerald-700">
                  Drop
                </button>
              )}
            </span>
          )
        })}
      </div>
    </>
  )
}
