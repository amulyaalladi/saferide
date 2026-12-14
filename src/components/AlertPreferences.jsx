import { ALERT_DISTANCES, getAlertPrefs, useApp } from '../store/AppContext'
import { formatDistance } from '../lib/geo'
import { Card, cx } from './ui'

const DISTANCE_TEXT = {
  2000: 'Early heads-up, about 5 minutes before',
  1500: 'Time to step out of the house',
  1000: 'Bus is almost at your stop',
}

/** Parent chooses which alerts to receive. Changes save immediately. */
export default function AlertPreferences() {
  const { currentUser, updateAlertPrefs, toast } = useApp()
  const prefs = getAlertPrefs(currentUser)

  const save = async (next, msg) => {
    if ((await updateAlertPrefs(next)).ok) toast(msg, 'success', 'Preferences saved')
  }

  const toggleDistance = (m) => {
    const on = prefs.distances.includes(m)
    const distances = on ? prefs.distances.filter((x) => x !== m) : [...prefs.distances, m]
    save({ ...prefs, distances }, `${formatDistance(m)} alert ${on ? 'off' : 'on'}.`)
  }

  return (
    <Card title="Alert preferences" subtitle="Choose when we notify you">
      <div className="space-y-2">
        <Toggle
          icon="🚦"
          label="Trip started"
          text="When the bus leaves school"
          checked={prefs.tripStarted}
          onChange={() => save({ ...prefs, tripStarted: !prefs.tripStarted }, `Trip started alert ${prefs.tripStarted ? 'off' : 'on'}.`)}
        />
        {ALERT_DISTANCES.map((m) => (
          <Toggle key={m} icon="📍" label={`Bus within ${formatDistance(m)}`} text={DISTANCE_TEXT[m]} checked={prefs.distances.includes(m)} onChange={() => toggleDistance(m)} />
        ))}
      </div>
      <p className="mt-3 text-xs text-slate-500">Boarded, absent and dropped alerts are always on.</p>
    </Card>
  )
}

function Toggle({ icon, label, text, checked, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      className={cx('flex w-full items-center gap-3 rounded-xl p-3 text-left ring-1 transition', checked ? 'bg-accent-50 ring-accent-200' : 'bg-white ring-slate-200 hover:bg-slate-50')}
    >
      <span className="text-lg">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-slate-800">{label}</span>
        <span className="block text-xs text-slate-500">{text}</span>
      </span>
      <span className={cx('relative h-6 w-11 shrink-0 rounded-full transition', checked ? 'bg-accent-600' : 'bg-slate-300')}>
        <span className={cx('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
      </span>
    </button>
  )
}
