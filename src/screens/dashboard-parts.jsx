import { useEffect, useRef } from 'react'
import { SbBuddy, SbIcon, SbSheet } from '../ui/sb/index.js'
import { dayName } from '../lib/assignments.js'
import { daysSince } from '../lib/class-stats.js'
import { getContentByRef } from '../lib/content.js'
import { topicTitleLocalized } from '../lib/topics.js'

// Pieces of the teacher dashboard (Dashboard*.jsx).

// The title of a lesson that is only known by its code, as in an assignment.
export const titleOf = (ref, lang) => topicTitleLocalized(ref, getContentByRef(ref)?.competency, lang)

const DATE_LANG = { en: 'en-PH', fil: 'fil-PH', taglish: 'en-PH' }

const dateIn = (lang, at, options) => new Date(at).toLocaleDateString(DATE_LANG[lang], options)
export const weekday = (at, lang) => dateIn(lang, at, { weekday: 'short' })

// One text for one, another for more: 'dash.studentsOne' and 'dash.students'.
export const plural = (tt, key, count, vars) => tt(count === 1 ? `${key}One` : key, { count, ...vars })

// base: 'dash.ago' | 'dash.lastActive'. Days come from class-stats.js.
export function agoText(tt, base, days) {
  if (days === null) return tt(`${base}.never`)
  if (days < 2) return tt(`${base}.${days ? 'yesterday' : 'today'}`)
  return tt(`${base}.days`, { count: days })
}

// "today, 10:12 AM"
export function whenText(tt, lang, at) {
  const days = daysSince(at, Date.now())
  const time = new Date(at).toLocaleTimeString(DATE_LANG[lang], { hour: 'numeric', minute: '2-digit' })
  return tt(`dash.at.${days === 0 ? 'today' : days === 1 ? 'yesterday' : 'date'}`, { time, date: dateIn(lang, at, { month: 'short', day: 'numeric' }) })
}

// "Whole class, due Monday"
export function dueText(tt, lang, who, due, now) {
  if (!due) return tt('dash.noDue', { who })
  return tt('dash.due', { who, day: dayName(tt, lang, due, now) })
}

// The colored top of a page, with the owl. tone: sun | sky | mint
export function Band({ title, pose, children, before }) {
  const titleRef = useRef(null)
  // A new page starts at its title, for screen readers.
  useEffect(() => { titleRef.current.focus({ preventScroll: true }) }, [])
  return (
    <div className="ac-band">
      <div className="ac-band-in">
        <div>
          {before}
          <h1 ref={titleRef} tabIndex={-1}>{title}</h1>
          {children}
        </div>
      </div>
      <div className="ac-gabo"><SbBuddy pose={pose} size={176} /></div>
    </div>
  )
}

// A bar without a plant. text: what it means, when that is not a percentage.
export function Bar({ pct, label, text }) {
  return (
    <span className="sb-vine" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-valuetext={text}>
      <i style={{ width: `${pct}%` }} />
    </span>
  )
}

// The blue board with one large number.
export function Board({ title, pct, note, children }) {
  return (
    <section className="ac-board sb-on-dark">
      <h2>{title}</h2>
      <strong>{pct}%</strong>
      <Bar pct={pct} label={title} />
      <p>{note}</p>
      {children}
    </section>
  )
}

// columns: [{ key, label, hidden }]. Divs with table roles, because a row becomes a small
// card on a phone.
export function Table({ label, columns, className = '', children }) {
  return (
    <div className={`ac-table ${className}`} role="table" aria-label={label}>
      <div role="rowgroup" className="ac-thead">
        <div role="row" className="ac-tr">
          {columns.map(({ key, label: text, hidden }) => <div key={key} role="columnheader">{hidden ? <span className="sr-only">{text}</span> : text}</div>)}
        </div>
      </div>
      <div role="rowgroup" className="ac-tbody">{children}</div>
    </div>
  )
}

// A question over the page. The safe answer comes first, so it has the focus.
// busy: closing is off while the laptop works, and while a PIN is shown.
export function AskDialog({ title, icon, busy = false, onClose, children, actions }) {
  return (
    <SbSheet
      variant="dialog"
      title={title}
      describedBy="dash-ask"
      icon={icon && <span className="sb-sheet-icon is-warning"><SbIcon name={icon} size={34} /></span>}
      onClose={() => !busy && onClose()}
    >
      <div id="dash-ask" className="ac-dialog">{children}</div>
      <div className="ac-dialog-end">{actions}</div>
    </SbSheet>
  )
}

export function BackToStudents({ tt, onClick }) {
  return (
    <button type="button" className="ac-crumb" onClick={onClick}><SbIcon name="back" size={20} />{tt('dash.back')}</button>
  )
}

