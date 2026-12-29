import { useId } from 'react'
import LessonIcon from '../LessonIcon.jsx'
import SbIcon from './Icons.jsx'

// One color per learning area, the same on every list.
export function domainTone(domain = '') {
  if (/measurement|geometry/i.test(domain)) return 'sky'
  if (/probability|statistics|data/i.test(domain)) return 'cheek'
  return 'sun'
}

// Card whose header button shows or hides its rows. With `locked` the rows stay
// open and the header is no longer a control, as when a search opens every group.
export function SbAccordion({ open, locked = false, onToggle, head, end, children }) {
  const bodyId = useId()
  return (
    <article className="sb-card sb-acc">
      <h2>
        <button type="button" aria-expanded={open} aria-controls={open ? bodyId : undefined} disabled={locked} onClick={onToggle}>
          {head}
          {!locked && <span className={`sb-acc-end ${end ? 'has-label' : ''}`}>{end}<SbIcon name="chevron" /></span>}
        </button>
      </h2>
      {open && <div id={bodyId}>{children}</div>}
    </article>
  )
}

// A lesson the learner can open. `children` go under the title; `action` is the
// word beside the arrow; `meter` gets a line of its own.
export function SbLessonRow({ lesson, title, action, meter, children, onClick }) {
  return (
    <button type="button" className="sb-lesson" onClick={onClick}>
      <span className={`sb-tile is-${domainTone(lesson.domain)}`}>
        <LessonIcon refId={lesson.ref} title={title} competency={lesson.competency} domain={lesson.domain} size={28} />
      </span>
      <span className="sb-lesson-body">
        <span className="sb-lesson-text"><strong>{title}</strong>{children}</span>
        <span className="sb-lesson-end">{action}<SbIcon name="arrowRight" /></span>
        {meter}
      </span>
    </button>
  )
}
