import { angleShape, clockShape } from '../lib/angle-figure.js'

const INK = 'var(--sb-ink, #1a1b2b)'
const BLUE = 'var(--sb-blue, #46659c)'
const stroke = { fill: 'none', stroke: INK, strokeWidth: 4, strokeLinecap: 'round', strokeLinejoin: 'round' }
const mark = { fill: 'none', stroke: BLUE, strokeWidth: 4, strokeLinecap: 'round' }

// Every angle is marked with an arc, never the square sign: that would name the answer.
function Angle({ degrees, turn }) {
  const { ends, arc, viewBox } = angleShape(degrees, turn)
  return (
    <Drawing viewBox={viewBox} label="A drawing of an angle">
      <path d={arc} {...mark} />
      <path d={`M ${ends[0].join(' ')} L 0 0 L ${ends[1].join(' ')}`} {...stroke} />
      <circle r="4" fill={INK} />
    </Drawing>
  )
}

function Clock({ hour }) {
  const { hourEnd, minuteEnd, arc } = clockShape(hour)
  return (
    <Drawing label={`A clock showing ${hour}:00`}>
      <circle r="64" {...stroke} />
      {[[12, 0, -52], [3, 52, 0], [6, 0, 52], [9, -52, 0]].map(([number, x, y]) => (
        <text key={number} x={x} y={y} fill={INK} fontSize="13" fontWeight="700" textAnchor="middle" dominantBaseline="central">{number}</text>
      ))}
      <path d={arc} {...mark} />
      <path d={`M 0 0 L ${minuteEnd[0]} ${minuteEnd[1] + 8}`} {...stroke} strokeWidth="3" />
      <path d={`M 0 0 L ${hourEnd.join(' ')}`} {...stroke} strokeWidth="6" />
      <circle r="4" fill={INK} />
    </Drawing>
  )
}

function Square() {
  return (
    <Drawing label="A square with one corner marked">
      <g transform="rotate(-12)">
        <path d="M -29 45 A 16 16 0 0 0 -45 29" {...mark} />
        <rect x="-45" y="-45" width="90" height="90" {...stroke} />
      </g>
    </Drawing>
  )
}

function Notebook() {
  return (
    <Drawing label="A notebook with one corner marked">
      <g transform="rotate(10)">
        <rect x="-38" y="-52" width="76" height="104" {...stroke} />
        <path d="M -24 -30 H 26 M -24 -12 H 26 M -24 6 H 26 M -46 -36 H -30 M -46 -12 H -30 M -46 12 H -30 M -46 36 H -30" {...stroke} strokeWidth="2.5" />
        <path d="M 38 36 A 16 16 0 0 0 22 52" {...mark} />
      </g>
    </Drawing>
  )
}

function Drawing({ viewBox = '-70 -70 140 140', label, children }) {
  return (
    <svg viewBox={viewBox} role="img" aria-label={label} className="h-32 w-32">
      {children}
    </svg>
  )
}

// figure: { angle, turn } | { clock: hour } | { object: 'square' | 'notebook' }
export default function AngleFigure({ figure }) {
  if (figure.clock) return <Clock hour={figure.clock} />
  if (figure.object === 'square') return <Square />
  if (figure.object === 'notebook') return <Notebook />
  return <Angle degrees={figure.angle} turn={figure.turn} />
}
