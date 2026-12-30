import { useId, useState } from 'react'
import { SbButton, SbTile } from '../ui/sb/index.js'
import { dayName, DONE_AT } from '../lib/assignments.js'
import { topicTitleLocalized } from '../lib/topics.js'
import './TeacherCard.css'

// What the teacher assigned, on the student's screens. `one` and `list` come from
// myAssignments(). Notes are written by the teacher and shown as text only.

function initials(name) {
  const words = name.trim().split(/\s+/)
  const letter = (word) => Array.from(word ?? '')[0] ?? ''
  return (letter(words[0]) + (words.length > 1 ? letter(words.at(-1)) : '')).toUpperCase()
}

const dueLine = (tt, lang, { due, done }) => (due && !done ? tt('from.due', { day: dayName(tt, lang, due, Date.now()) }) : null)
const stateLine = (tt, { done, percent }) => tt(done ? 'from.done' : 'from.goal', { goal: DONE_AT, percent })

function Head({ id, tt, lang, teacher, one }) {
  return (
    <div className="ac-from-head">
      <span className="ac-face" aria-hidden="true">{initials(teacher)}</span>
      <div>
        <h2 id={id}>{tt('from.title')}</h2>
        <span className="ac-muted">{[teacher, dueLine(tt, lang, one)].filter(Boolean).join(' · ')}</span>
      </div>
    </div>
  )
}

function Task({ tt, lang, one, due, onStart }) {
  const title = topicTitleLocalized(one.lesson.ref, one.lesson.competency, lang)
  return (
    <div className="ac-task">
      <SbTile icon={one.done ? 'check' : 'clipboard'} />
      <div>
        <b>{title}</b>
        {due && <span className="ac-muted">{due}</span>}
        <span className="ac-muted">{stateLine(tt, one)}</span>
      </div>
      <SbButton variant={one.done ? 'ghost' : 'primary'} aria-label={`${tt(one.done ? 'from.review' : 'progress.start')}: ${title}`} onClick={() => onStart(one)}>
        {tt(one.done ? 'from.review' : 'progress.start')}
      </SbButton>
    </div>
  )
}

// Lessons: the assignment with the nearest due date, and the others behind a link.
export default function TeacherCard({ tt, lang, teacher, list, onStart }) {
  const id = useId()
  const [all, setAll] = useState(false)
  const [first, ...rest] = list
  return (
    <section className="ac-from" aria-labelledby={id}>
      <Head id={id} tt={tt} lang={lang} teacher={teacher} one={first} />
      {first.note && <q>{first.note}</q>}
      <Task tt={tt} lang={lang} one={first} onStart={onStart} />
      {all && rest.length > 0 && (
        <ul className="ac-from-rest">
          {rest.map((one) => (
            <li key={one.id}>
              {one.note && <q>{one.note}</q>}
              <Task tt={tt} lang={lang} one={one} due={dueLine(tt, lang, one)} onStart={onStart} />
            </li>
          ))}
        </ul>
      )}
      {rest.length > 0 && (
        <SbButton variant="link" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? tt('from.less') : tt(rest.length === 1 ? 'from.moreOne' : 'from.more', { count: rest.length })}
        </SbButton>
      )}
    </section>
  )
}

// The same card at the top of the lesson itself.
export function TeacherNote({ tt, lang, teacher, one }) {
  const id = useId()
  return (
    <section className="ac-from is-note" aria-labelledby={id}>
      <Head id={id} tt={tt} lang={lang} teacher={teacher} one={one} />
      {one.note && <q>{one.note}</q>}
      {one.done && <p>{stateLine(tt, one)}</p>}
    </section>
  )
}
