import { useId } from 'react'

/**
 * Flat 2D illustration of a school bus driving through town.
 * The skyline and trees scroll past at different speeds (parallax), the lane
 * markings run under the bus, and the wheels spin, so the bus appears to drive.
 *
 * variant:
 *  - "parent": one bus heading towards a house with a location pin
 *  - "driver": one bus with bus-stop signs going by
 *  - "admin":  a small fleet of buses in different colours
 */
export default function Scene2D({ variant = 'parent', busColors = ['#facc15'], className = '' }) {
  const id = useId().replace(/:/g, '')
  const colors = variant === 'admin' ? [busColors[0] ?? '#facc15', busColors[1] ?? '#818cf8', busColors[2] ?? '#fb7185'] : [busColors[0] ?? '#facc15']

  return (
    <svg viewBox="0 0 800 220" preserveAspectRatio="xMidYMax slice" className={className} role="img" aria-label="Animated school bus illustration">
      <defs>
        <linearGradient id={`road-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#334155" />
          <stop offset="1" stopColor="#1e293b" />
        </linearGradient>
        <clipPath id={`clip-${id}`}>
          <rect width="800" height="220" />
        </clipPath>
      </defs>

      <g clipPath={`url(#clip-${id})`}>
        {/* Sun */}
        <circle cx="690" cy="52" r="26" fill="#fde68a" opacity="0.9" />
        <circle cx="690" cy="52" r="40" fill="#fde68a" opacity="0.18" />

        {/* Clouds */}
        <g className="scene-cloud" opacity="0.7">
          <Cloud x={0} y={30} />
        </g>
        <g className="scene-cloud" style={{ animationDelay: '-19s' }} opacity="0.5">
          <Cloud x={0} y={70} scale={0.7} />
        </g>

        {/* Far skyline (slow) */}
        <g className="scene-drift-slow" fill="#ffffff" opacity="0.13">
          <Skyline />
          <g transform="translate(800 0)">
            <Skyline />
          </g>
        </g>

        {/* Near trees, houses, stops (faster) */}
        <g className="scene-drift-fast">
          <Foreground variant={variant} />
          <g transform="translate(800 0)">
            <Foreground variant={variant} />
          </g>
        </g>

        {/* Road */}
        <rect y="168" width="800" height="52" fill={`url(#road-${id})`} />
        <rect y="166" width="800" height="4" fill="#94a3b8" opacity="0.6" />
        <line x1="0" y1="194" x2="800" y2="194" stroke="#fde047" strokeWidth="3" strokeDasharray="26 22" className="scene-lane" />

        {/* Buses */}
        {variant === 'admin' ? (
          <>
            <Bus x={90} color={colors[1]} scale={0.8} delay="-0.2s" />
            <Bus x={330} color={colors[0]} delay="-0.4s" />
            <Bus x={560} color={colors[2]} scale={0.8} delay="-0.1s" />
          </>
        ) : (
          <Bus x={variant === 'parent' ? 250 : 320} color={colors[0]} />
        )}

        {/* Destination pin for parents */}
        {variant === 'parent' && (
          <g transform="translate(640 92)">
            <circle cx="0" cy="40" r="10" fill="#f472b6" className="scene-ping" />
            <path d="M0 40 C -14 22 -14 4 0 4 C 14 4 14 22 0 40 Z" fill="#f43f5e" />
            <circle cx="0" cy="16" r="5" fill="#fff" />
          </g>
        )}
      </g>
    </svg>
  )
}

function Cloud({ x, y, scale = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} fill="#ffffff">
      <ellipse cx="40" cy="16" rx="34" ry="14" />
      <ellipse cx="66" cy="10" rx="24" ry="14" />
      <ellipse cx="18" cy="12" rx="18" ry="10" />
    </g>
  )
}

function Skyline() {
  const blocks = [
    [0, 90, 40], [44, 70, 30], [78, 104, 46], [128, 80, 28], [160, 60, 52], [216, 96, 34],
    [254, 74, 44], [302, 110, 30], [336, 66, 56], [396, 88, 38], [438, 58, 30], [472, 98, 50],
    [526, 76, 34], [564, 106, 42], [610, 64, 30], [644, 92, 54], [702, 72, 36], [742, 100, 58],
  ]
  return (
    <g>
      {blocks.map(([x, h, w]) => (
        <rect key={x} x={x} y={168 - h} width={w} height={h} rx="3" />
      ))}
    </g>
  )
}

function Tree({ x, s = 1 }) {
  return (
    <g transform={`translate(${x} 168) scale(${s})`}>
      <rect x="-3" y="-22" width="6" height="22" fill="#78350f" opacity="0.8" />
      <circle cx="0" cy="-32" r="16" fill="#22c55e" />
      <circle cx="-8" cy="-26" r="10" fill="#16a34a" />
    </g>
  )
}

function House({ x, roof = '#f43f5e' }) {
  return (
    <g transform={`translate(${x} 168)`}>
      <rect x="-22" y="-34" width="44" height="34" fill="#f8fafc" />
      <path d="M-28 -32 L0 -56 L28 -32 Z" fill={roof} />
      <rect x="-6" y="-18" width="12" height="18" fill="#94a3b8" />
      <rect x="-17" y="-28" width="9" height="8" fill="#7dd3fc" />
      <rect x="8" y="-28" width="9" height="8" fill="#7dd3fc" />
    </g>
  )
}

function StopSign({ x }) {
  return (
    <g transform={`translate(${x} 168)`}>
      <rect x="-1.5" y="-46" width="3" height="46" fill="#e2e8f0" />
      <rect x="-14" y="-60" width="28" height="18" rx="4" fill="#0ea5e9" />
      <text x="0" y="-47" textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff" fontFamily="system-ui, sans-serif">
        STOP
      </text>
    </g>
  )
}

function Foreground({ variant }) {
  return (
    <g>
      <Tree x={40} />
      <Tree x={150} s={0.8} />
      {variant !== 'admin' ? <House x={230} roof="#a855f7" /> : <Tree x={230} s={1.1} />}
      <Tree x={320} s={0.9} />
      {variant === 'driver' ? <StopSign x={400} /> : <House x={420} roof="#f97316" />}
      <Tree x={510} />
      <Tree x={590} s={0.75} />
      {variant === 'driver' ? <StopSign x={680} /> : <House x={680} roof="#0ea5e9" />}
      <Tree x={760} s={0.9} />
    </g>
  )
}

/** Side view of a school bus. `x` is the left edge on the road. */
function Bus({ x, color = '#facc15', scale = 1, delay = '0s' }) {
  return (
    <g transform={`translate(${x} ${186 - 70 * scale}) scale(${scale})`}>
      <ellipse cx="80" cy="74" rx="78" ry="5" fill="#000" opacity="0.25" />
      <g className="scene-bob" style={{ animationDelay: delay }}>
        {/* Body */}
        <path d="M6 14 Q6 4 16 4 L132 4 Q148 4 152 18 L160 44 Q162 50 162 56 L162 60 Q162 66 156 66 L10 66 Q4 66 4 60 Z" fill={color} />
        <rect x="4" y="44" width="158" height="5" fill="#0f172a" opacity="0.18" />
        {/* Windows */}
        {[14, 40, 66, 92].map((wx) => (
          <rect key={wx} x={wx} y="12" width="22" height="20" rx="3" fill="#e0f2fe" />
        ))}
        <path d="M120 12 L140 12 Q146 12 148 18 L152 32 L120 32 Z" fill="#bae6fd" />
        {/* Door */}
        <rect x="120" y="36" width="16" height="26" rx="2" fill="#0f172a" opacity="0.15" />
        {/* Lights */}
        <rect x="156" y="50" width="6" height="6" rx="1.5" fill="#fef9c3" />
        <rect x="4" y="50" width="5" height="6" rx="1.5" fill="#f87171" />
        <text x="62" y="58" textAnchor="middle" fontSize="9" fontWeight="800" fill="#0f172a" opacity="0.7" fontFamily="system-ui, sans-serif" letterSpacing="1">
          SCHOOL BUS
        </text>
      </g>
      <Wheel cx={36} />
      <Wheel cx={128} />
    </g>
  )
}

function Wheel({ cx }) {
  return (
    <g transform={`translate(${cx} 66)`}>
      <circle r="11" fill="#0f172a" />
      <g className="scene-wheel">
        <circle r="5.5" fill="#cbd5e1" />
        <rect x="-1" y="-5.5" width="2" height="11" fill="#64748b" />
        <rect x="-5.5" y="-1" width="11" height="2" fill="#64748b" />
      </g>
    </g>
  )
}
