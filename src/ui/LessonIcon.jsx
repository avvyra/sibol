import { topicTitle } from '../lib/topics.js'

const ICON_RULES = [
  ['tessellation', /tessellat|tile|tiling/i],
  ['transformation', /transformation|translation|reflection|rotation|rotate|reflect|slide/i],
  ['volume', /volume|cube|cubic|solid figure|3-dimensional|3d shape/i],
  ['fraction', /fraction|numerator|denominator|halves|quarters/i],
  ['multiplication', /multipli|product|factor|equal groups/i],
  ['division', /division|divide|quotient|sharing groups/i],
  ['ratio', /ratio|proportion|percent/i],
  ['statistics', /statistics|probability|data|graph|chart/i],
  ['measurement', /measurement|measure|length|distance|mass|capacity|perimeter|area|time|calendar|clock|duration|money|currency/i],
  ['geometry', /geometry|shape|angle|triangle|quadrilateral|circle|line/i],
]

// Lessons with a drawing of their own in the lists. Matched on the short English title.
const TOPIC_RULES = [
  ['protractor', /^Measuring Angles$/],
  ['symmetry', /Symmetr/],
  ['clock', /\bTime\b|^Clock/],
  ['shapes', /^Shape (Properties|Heights)$|^Classifying Shapes$|Quadrilaterals$/],
]

export function lessonIconKind({ refId = '', title = '', competency = '', domain = '' } = {}) {
  const lessonSource = [title, competency].join(' ')
  const specificKind = ICON_RULES.find(([, pattern]) => pattern.test(lessonSource))?.[0]
  if (specificKind) return specificKind
  if (/statistics|probability|data/i.test(domain) || /SP|DP/.test(refId)) return 'statistics'
  if (/measurement|geometry/i.test(domain) || /MG/.test(refId)) return 'geometry'
  return 'number'
}

function topicKind({ refId, competency }) {
  const title = topicTitle(refId, competency)
  return TOPIC_RULES.find(([, pattern]) => pattern.test(title))?.[0]
}

// look: line | board (the "continue" card) | tile (the lesson lists: filled, and drawn
// for the topic where it has a drawing of its own).
export default function LessonIcon({ refId, title, competency, domain, size = 32, strokeWidth = 3.6, look = 'line', decorative = true, label }) {
  const kind = lessonIconKind({ refId, title, competency, domain })
  const topic = look === 'tile' ? topicKind({ refId, competency }) : undefined
  const accessibility = decorative
    ? { 'aria-hidden': true }
    : { role: 'img', 'aria-label': label }

  return (
    <svg viewBox="0 0 48 48" width={size} height={size} data-icon-kind={topic ?? kind} focusable="false" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" {...accessibility}>
      {look !== 'line' && FILLED[topic ?? kind] ? FILLED[topic ?? kind] : <IconPaths kind={kind} />}
    </svg>
  )
}

const SUN = '#ffcb3d'
const PALE_SUN = '#ffe08c'
const LEAF = '#8fabd6'

// `sb-icon-accent` takes the accent color of the place it is drawn in.
const FILLED = {
  geometry: <><path d="M8 38 32 9M8 38h32" strokeWidth="3.6" /><path d="M13.5 35.3 24.3 22.2A17 17 0 0 1 30.5 35.3Z" fill={SUN} stroke={SUN} strokeWidth="1" /></>,
  measurement: <><path d="M6 32 32 6 42 16 16 42Z" fill={PALE_SUN} /><path d="M12 26 16 30M18 20 24 26M24 14 28 18" /></>,
  transformation: <><path d="M8 31h13V18H8Zm20-13h12v12H28Z" fill={LEAF} /><path className="sb-icon-accent" d="M20 12h13l-4-4m4 4-4 4M27 36H14l4 4m-4-4 4-4" /></>,
  protractor: <><path d="M5 37A19 19 0 0 1 43 37Z" fill={PALE_SUN} /><path className="sb-icon-accent" d="M24 37 36 14" strokeWidth="3.4" /></>,
  shapes: <><path d="M24 5 34 21H14ZM6 27H20V41H6Z" fill={LEAF} /><circle cx="34.5" cy="34" r="7.5" fill={SUN} /></>,
  symmetry: <><path d="M18 12V36H5ZM30 12V36H43Z" fill={LEAF} /><path className="sb-icon-accent" d="M24 6V11M24 18V23M24 30V35M24 42V43" /></>,
  clock: <><circle cx="24" cy="24" r="18" fill={PALE_SUN} /><path className="sb-icon-accent" d="M24 13V24L31 28" strokeWidth="3.4" /></>,
}

function IconPaths({ kind }) {
  if (kind === 'tessellation') return <><path d="m8 18 8-5 8 5-8 5Zm16 0 8-5 8 5-8 5ZM16 29l8-5 8 5-8 5Z" /><path d="m8 18 8 11 8-11 8 11 8-11" /></>
  if (kind === 'transformation') return <><path d="M8 31h13V18H8Zm20-13h12v12H28Z" /><path className="sb-icon-accent" d="M20 12h13l-4-4m4 4-4 4M27 36H14l4 4m-4-4 4-4" /></>
  if (kind === 'volume') return <><path d="m11 16 13-7 13 7v17l-13 7-13-7Z" /><path className="sb-icon-accent" d="m11 16 13 7 13-7M24 23v17" /></>
  if (kind === 'fraction') return <><circle cx="24" cy="24" r="16" /><path className="sb-icon-accent" d="M24 8v32M24 24h16" /></>
  if (kind === 'multiplication') return <path d="m13 13 22 22m0-22L13 35" />
  if (kind === 'division') return <><path d="M10 24h28" /><path className="sb-icon-accent" d="M24 12h.01M24 36h.01" /></>
  if (kind === 'ratio') return <><path d="M8 35h32M13 35l8-20 6 20M35 35l-8-20" /><path className="sb-icon-accent" d="M9 15h30" /></>
  if (kind === 'statistics') return <><path d="M9 39V26h7v13M21 39V13h7v26M33 39V20h7v19" /><path className="sb-icon-accent" d="M6 39h36" /></>
  if (kind === 'measurement') return <><path d="m9 34 25-25 7 7-25 25Z" /><path className="sb-icon-accent" d="m16 31 4 4m0-8 4 4m0-8 4 4m0-8 4 4" /></>
  if (kind === 'geometry') return <><path d="M8 38 32 9M8 38h32" /><path className="sb-icon-accent" d="M19 38a11 11 0 0 0-4-8.5" /></>
  return <><path d="M9 18h30M9 31h30" /><path className="sb-icon-accent" d="M19 9l-4 30M33 9l-4 30" /></>
}
