import Scene2D from './Scene2D'

/**
 * Gradient page header with an animated 2D bus scene along the bottom.
 * Colours come from the role theme (accent / accent2).
 */
export default function HeroBanner({ eyebrow, title, subtitle, actions, chips, scene = 'parent', busColors }) {
  return (
    <section className="relative mb-6 overflow-hidden rounded-3xl bg-gradient-to-br from-accent-600 via-accent-700 to-accent2-600 text-white shadow-lg shadow-accent-900/20">
      {/* Decorative 2D shapes */}
      <div className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
      <div className="pointer-events-none absolute right-24 top-6 h-20 w-20 rotate-12 rounded-2xl border-4 border-white/15" />
      <div className="float-y pointer-events-none absolute right-1/3 top-10 h-3 w-3 rounded-full bg-white/40" />
      <div className="float-y pointer-events-none absolute left-1/2 top-24 h-2 w-2 rounded-full bg-white/30" style={{ animationDelay: '-2s' }} />

      <div className="relative z-10 flex flex-wrap items-start justify-between gap-4 px-6 pt-6 sm:px-8 sm:pt-8">
        <div className="max-w-2xl">
          {eyebrow && <p className="text-xs font-semibold uppercase tracking-widest text-white/70">{eyebrow}</p>}
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-white/80 sm:text-base">{subtitle}</p>}
          {chips?.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {chips.map((c) => (
                <span key={c.label} className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold ring-1 ring-white/25 backdrop-blur-sm">
                  {c.dot && <span className={`h-2 w-2 rounded-full ${c.dot}`} />}
                  {c.label}
                </span>
              ))}
            </div>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-white/95 p-2 text-slate-800 shadow-lg">{actions}</div>}
      </div>

      <Scene2D variant={scene} busColors={busColors} className="relative -mt-2 block h-32 w-full sm:h-40" />
    </section>
  )
}
