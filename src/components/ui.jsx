import { useEffect } from 'react'

const cx = (...c) => c.filter(Boolean).join(' ')

const BUTTON_VARIANTS = {
  primary: 'bg-gradient-to-r from-accent-600 to-accent2-500 text-white shadow-accent-600/30 hover:shadow-md hover:brightness-110 focus-visible:outline-accent-600',
  secondary: 'bg-white text-slate-700 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 hover:ring-accent-300',
  success: 'bg-gradient-to-r from-emerald-600 to-teal-500 text-white shadow-emerald-600/30 hover:shadow-md hover:brightness-110',
  danger: 'bg-gradient-to-r from-rose-600 to-pink-500 text-white shadow-rose-600/30 hover:shadow-md hover:brightness-110',
  warning: 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-amber-500/30 hover:shadow-md hover:brightness-110',
  ghost: 'text-slate-600 shadow-none hover:bg-slate-100',
}
const BUTTON_SIZES = { sm: 'px-2.5 py-1.5 text-xs', md: 'px-3.5 py-2 text-sm', lg: 'px-5 py-2.5 text-base' }

export function Button({ variant = 'primary', size = 'md', className, type = 'button', ...props }) {
  return (
    <button
      type={type}
      className={cx(
        'inline-flex items-center justify-center gap-1.5 rounded-lg font-semibold shadow-sm transition duration-200 hover:-translate-y-px active:translate-y-0 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50',
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className,
      )}
      {...props}
    />
  )
}

export function Card({ title, subtitle, actions, children, className, bodyClassName }) {
  return (
    <section className={cx('rounded-2xl bg-white/90 shadow-sm ring-1 ring-slate-200/80 backdrop-blur-sm transition-shadow duration-300 hover:shadow-md', className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            {title && (
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                <span className="h-4 w-1 rounded-full bg-gradient-to-b from-accent-500 to-accent2-500" />
                {title}
              </h2>
            )}
            {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cx('p-5', bodyClassName)}>{children}</div>
    </section>
  )
}

const BADGE_COLORS = {
  slate: 'bg-slate-100 text-slate-700 ring-slate-200',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  red: 'bg-rose-50 text-rose-700 ring-rose-200',
  amber: 'bg-amber-50 text-amber-700 ring-amber-200',
  blue: 'bg-sky-50 text-sky-700 ring-sky-200',
  indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  accent: 'bg-accent-50 text-accent-700 ring-accent-200',
}

export function Badge({ color = 'slate', children, className, dot }) {
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', BADGE_COLORS[color], className)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  )
}

const fieldClass =
  'block w-full rounded-lg border-0 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 transition focus:ring-2 focus:ring-inset focus:ring-accent-500'

export function Field({ label, hint, error, children, className }) {
  return (
    <label className={cx('block', className)}>
      {label && <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>}
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-rose-600">{error}</span>}
    </label>
  )
}

export function Input({ label, hint, error, className, ...props }) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      <input className={fieldClass} {...props} />
    </Field>
  )
}

export function Select({ label, hint, className, children, ...props }) {
  return (
    <Field label={label} hint={hint} className={className}>
      <select className={fieldClass} {...props}>
        {children}
      </select>
    </Field>
  )
}

// Gradient tile + matching corner blob for each tone.
const STAT_TONES = {
  indigo: { tile: 'from-accent-500 to-accent2-500 shadow-accent-500/30', blob: 'bg-accent-100' },
  green: { tile: 'from-emerald-500 to-teal-400 shadow-emerald-500/30', blob: 'bg-emerald-100' },
  amber: { tile: 'from-amber-400 to-orange-500 shadow-amber-500/30', blob: 'bg-amber-100' },
  red: { tile: 'from-rose-500 to-pink-500 shadow-rose-500/30', blob: 'bg-rose-100' },
  blue: { tile: 'from-sky-500 to-blue-500 shadow-sky-500/30', blob: 'bg-sky-100' },
}

export function Stat({ label, value, icon, hint, tone = 'indigo' }) {
  const t = STAT_TONES[tone] ?? STAT_TONES.indigo
  return (
    <div className="group relative flex items-center gap-4 overflow-hidden rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/80 transition duration-300 hover:-translate-y-1 hover:shadow-lg">
      <div className={cx('pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-70 transition-transform duration-500 group-hover:scale-125', t.blob)} />
      <div className={cx('relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-2xl shadow-lg transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110', t.tile)}>
        {icon}
      </div>
      <div className="relative min-w-0">
        <p className="text-sm text-slate-500">{label}</p>
        <p className="text-2xl font-bold text-slate-900">{value}</p>
        {hint && <p className="truncate text-xs text-slate-500">{hint}</p>}
      </div>
    </div>
  )
}

export function Modal({ open, onClose, title, children, footer, size = 'md' }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  const widths = { md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }
  return (
    <div className="fixed inset-0 z-[2000] flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className={cx('flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-xl sm:rounded-2xl', widths[size])}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="h-1.5 shrink-0 rounded-t-2xl bg-gradient-to-r from-accent-500 via-accent2-500 to-accent-400" />
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Close">
            ✕
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3">{footer}</div>}
      </div>
    </div>
  )
}

export function Empty({ icon = '📭', title, text, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-accent-200 bg-accent-50/40 px-6 py-10 text-center">
      <div className="float-y flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-4xl shadow-md ring-1 ring-accent-100">{icon}</div>
      <p className="mt-3 font-semibold text-slate-800">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-slate-500">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Avatar({ name, src, size = 'md' }) {
  const sizes = { sm: 'h-8 w-8 text-xs', md: 'h-10 w-10 text-sm', lg: 'h-14 w-14 text-lg' }
  if (src) return <img src={src} alt={name} className={cx('shrink-0 rounded-full object-cover', sizes[size])} />
  const letters = (name || '?')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')
  // Stable colour per name so avatars are easy to tell apart.
  const palette = ['from-accent-400 to-accent2-500', 'from-sky-400 to-blue-500', 'from-emerald-400 to-teal-500', 'from-amber-400 to-orange-500', 'from-rose-400 to-pink-500', 'from-violet-400 to-purple-500']
  const hue = [...(name || '?')].reduce((a, ch) => a + ch.charCodeAt(0), 0) % palette.length
  return (
    <div className={cx('flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-semibold text-white shadow-sm ring-2 ring-white', palette[hue], sizes[size])}>
      {letters}
    </div>
  )
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="bg-gradient-to-r from-slate-900 via-accent-800 to-accent2-600 bg-clip-text text-2xl font-extrabold tracking-tight text-transparent sm:text-3xl">{title}</h1>
        <div className="mt-2 h-1 w-16 rounded-full bg-gradient-to-r from-accent-500 to-accent2-500" />
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function Segmented({ value, onChange, options }) {
  return (
    <div className="inline-flex rounded-lg bg-slate-100 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cx(
            'whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition',
            value === o.value ? 'bg-white text-accent-700 shadow-sm ring-1 ring-accent-200' : 'text-slate-500 hover:text-slate-700',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export { cx }
