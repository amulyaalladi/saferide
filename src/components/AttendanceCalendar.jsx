import { useMemo, useState } from 'react'
import { dateKey, fmtTime } from '../lib/utils'
import { Badge, Button, cx } from './ui'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/**
 * Monthly attendance calendar.
 * records: { 'YYYY-MM-DD': { status: 'present'|'absent', boardedAt, droppedAt } }
 */
export default function AttendanceCalendar({ records }) {
  const [cursor, setCursor] = useState(() => {
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const [selected, setSelected] = useState(() => dateKey())
  const todayKey = dateKey()

  const { cells, summary } = useMemo(() => {
    const year = cursor.getFullYear()
    const month = cursor.getMonth()
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const lead = new Date(year, month, 1).getDay()
    const list = Array.from({ length: lead }, () => null)
    let present = 0
    let absent = 0
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day)
      const key = dateKey(d)
      const rec = records[key]
      if (rec?.status === 'present') present++
      if (rec?.status === 'absent') absent++
      list.push({ day, key, rec, weekend: d.getDay() === 0 || d.getDay() === 6, future: key > todayKey })
    }
    const total = present + absent
    return { cells: list, summary: { present, absent, rate: total ? Math.round((present / total) * 100) : null } }
  }, [cursor, records, todayKey])

  const shift = (n) => setCursor((c) => new Date(c.getFullYear(), c.getMonth() + n, 1))
  const isCurrentMonth = cursor.getFullYear() === new Date().getFullYear() && cursor.getMonth() === new Date().getMonth()
  const sel = records[selected]

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
      <div>
        <div className="mb-4 flex items-center justify-between">
          <Button variant="secondary" size="sm" onClick={() => shift(-1)} aria-label="Previous month">
            ←
          </Button>
          <h3 className="text-lg font-semibold">{cursor.toLocaleDateString([], { month: 'long', year: 'numeric' })}</h3>
          <Button variant="secondary" size="sm" onClick={() => shift(1)} disabled={isCurrentMonth} aria-label="Next month">
            →
          </Button>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-semibold uppercase text-slate-400">
          {WEEKDAYS.map((w) => (
            <div key={w} className="py-1">
              {w}
            </div>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1.5">
          {cells.map((c, i) =>
            c ? (
              <button
                key={c.key}
                type="button"
                onClick={() => setSelected(c.key)}
                className={cx(
                  'relative flex aspect-square flex-col items-center justify-center rounded-lg text-sm font-medium transition',
                  c.rec?.status === 'present' && 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200',
                  c.rec?.status === 'absent' && 'bg-rose-100 text-rose-800 hover:bg-rose-200',
                  !c.rec && c.weekend && 'bg-slate-50 text-slate-300',
                  !c.rec && !c.weekend && 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50',
                  c.future && 'opacity-40',
                  c.key === todayKey && 'ring-2 ring-accent-500',
                  c.key === selected && 'outline-2 outline-offset-1 outline-slate-900',
                )}
              >
                {c.day}
                {c.rec && <span className="text-[10px] leading-none">{c.rec.status === 'present' ? '✓' : '✕'}</span>}
              </button>
            ) : (
              <div key={`e${i}`} />
            ),
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-500">
          <Legend className="bg-emerald-100" label="Present" />
          <Legend className="bg-rose-100" label="Absent" />
          <Legend className="bg-white ring-1 ring-slate-200" label="No trip / not marked" />
          <Legend className="bg-white ring-2 ring-accent-500" label="Today" />
        </div>
      </div>

      <aside className="space-y-4">
        <div className="grid grid-cols-3 gap-2 lg:grid-cols-1">
          <SummaryBox label="Present" value={summary.present} tone="text-emerald-600" />
          <SummaryBox label="Absent" value={summary.absent} tone="text-rose-600" />
          <SummaryBox label="Attendance" value={summary.rate == null ? '—' : `${summary.rate}%`} tone="text-accent-600" />
        </div>
        <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
          <p className="text-sm font-semibold">
            {new Date(selected + 'T00:00').toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'short' })}
          </p>
          {!sel && <p className="mt-2 text-sm text-slate-500">No attendance recorded.</p>}
          {sel?.status === 'absent' && (
            <div className="mt-2">
              <Badge color="red">Absent</Badge>
            </div>
          )}
          {sel?.status === 'present' && (
            <dl className="mt-2 space-y-1 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Boarded</dt>
                <dd className="font-medium">{fmtTime(sel.boardedAt)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Dropped</dt>
                <dd className="font-medium">{sel.droppedAt ? fmtTime(sel.droppedAt) : 'On the way'}</dd>
              </div>
            </dl>
          )}
        </div>
      </aside>
    </div>
  )
}

function Legend({ className, label }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cx('h-3 w-3 rounded', className)} />
      {label}
    </span>
  )
}

function SummaryBox({ label, value, tone }) {
  return (
    <div className="rounded-xl bg-white p-3 text-center ring-1 ring-slate-200">
      <p className={cx('text-2xl font-bold', tone)}>{value}</p>
      <p className="text-xs text-slate-500">{label}</p>
    </div>
  )
}
