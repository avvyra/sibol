import { useState } from 'react'
import iconChart from '../assets/art/icon-chart.webp'
import iconGeometry from '../assets/art/icon-geometry.webp'
import iconNumbers from '../assets/art/icon-numbers.webp'
import { domainTone, SbButton, SbMasteryMeter } from '../ui/sb/index.js'
import { answersPerDay, lessonsByArea, mistakesInARow } from '../lib/class-stats.js'
import { topicTitleLocalized } from '../lib/topics.js'
import { agoText, BackToStudents, Band, Board, dueText, plural, titleOf, weekday } from './dashboard-parts.jsx'

const AREA_ART = { sky: iconGeometry, sun: iconNumbers, cheek: iconChart }
const MISTAKES_FIRST = 2

// Dashboard: one student. `detail` is what the laptop sent about this student, or
// undefined when it was never loaded; the mastery comes from the class.
export default function DashboardStudent({ tt, lang, board, stats, now, off, student, detail, className, note, onBack, onAssign }) {
  const title = (lesson) => topicTitleLocalized(lesson.ref, lesson.competency, lang)
  const { first, next } = student
  const assign = (ref) => onAssign({ studentId: student.id, ref, back: true })
  const inARow = detail && next?.kind === 'lowest' ? mistakesInARow(detail.mistakes, next.lesson.ref) : 0
  const masteryNote = student.started
    ? plural(tt, 'dash.started', student.started, { percent: stats.pct })
    : tt('dash.startedNone', { percent: stats.pct })
  // In place of a part that was not loaded.
  const missing = off ? <p className="ac-muted ac-blank">{tt('dash.needLaptop')}</p> : <div className="ac-wait is-short" aria-hidden="true" />

  return (
    <main className="ac-view is-sky">
      <Band title={student.name} pose="owl-think" before={<BackToStudents tt={tt} onClick={onBack} />}>
        <p>{className} · {agoText(tt, 'dash.lastActive', student.quietDays)}</p>
      </Band>
      <div className="ac-main">
        {note}
        <div className="ac-cols">
          <div className="ac-stack">
            <section className="ac-card">
              <div className="ac-head">
                <h2>{tt('dash.byLesson')}</h2>
                <SbButton className="is-mini" disabled={off} onClick={() => assign()}>{tt('dash.guideName', { name: first })}</SbButton>
              </div>
              {lessonsByArea(student.entries).map((area) => <Area key={area.domain} tt={tt} area={area} title={title} off={off} onAssign={assign} />)}
            </section>
            <section className="ac-card">
              <h2>{tt('dash.mistakes')}</h2>
              {detail ? <Mistakes tt={tt} mistakes={detail.mistakes} first={first} /> : missing}
            </section>
          </div>

          <aside className="ac-stack ac-side">
            <Board title={tt('dash.masteryOf', { name: first })} pct={student.pct} note={masteryNote} />
            {next && (
              <section className="ac-hint">
                <h2>{tt('dash.next')}</h2>
                <p>
                  <b>{title(next.lesson)}</b> {tt(`dash.next.${next.kind}`, { name: first, percent: Math.round(next.score * 100) })}
                  {inARow > 1 && ` ${tt('dash.next.mistakes', { count: inARow })}`}
                </p>
                <SbButton variant="sun" full disabled={off} onClick={() => assign(next.lesson.ref)}>{tt('dash.assignThis')}</SbButton>
              </section>
            )}
            <section className="ac-card">
              <h2>{tt('dash.answered')}</h2>
              <p className="ac-muted">{tt('dash.week')}</p>
              {detail ? (
                <ul className="ac-days">
                  {answersPerDay(detail.answerTimes, now).map(({ day, count }) => <li key={day} className={count ? 'is-on' : ''}><i>{count || '–'}</i>{weekday(day, lang)}</li>)}
                </ul>
              ) : missing}
            </section>
            <section className="ac-card">
              <h2>{tt('dash.assigned')}</h2>
              {detail ? <Assigned tt={tt} lang={lang} list={detail.assignments} board={board} student={student} now={now} /> : missing}
            </section>
          </aside>
        </div>
      </div>
    </main>
  )
}

function Area({ tt, area, title, off, onAssign }) {
  const [all, setAll] = useState(false)
  const tone = domainTone(area.domain)
  return (
    <>
      <h3 className={`ac-dom is-${tone}`}><img src={AREA_ART[tone]} alt="" />{tt(`domain.${area.domain}`)}</h3>
      <ul className="ac-topics">
        {(all ? area.entries : area.short).map(({ lesson, score, started }) => (
          <li key={lesson.ref}>
            <b>{title(lesson)}</b>
            {started ? <SbMasteryMeter className="ac-m" score={score} label={title(lesson)} /> : <span className="ac-muted is-new">{tt('dash.notStarted')}</span>}
            <SbButton variant="ghost" className="is-mini" disabled={off} aria-label={tt('dash.assignName', { lesson: title(lesson) })} onClick={() => onAssign(lesson.ref)}>{tt('dash.assign')}</SbButton>
          </li>
        ))}
      </ul>
      {area.more > 0 && (
        <SbButton variant="link" className="ac-more" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? tt('dash.fewerLessons') : plural(tt, 'dash.moreLessons', area.more)}
        </SbButton>
      )}
    </>
  )
}

function Mistakes({ tt, mistakes, first }) {
  const [all, setAll] = useState(false)
  if (!mistakes.length) return <p className="ac-muted ac-blank">{tt('dash.noMistakes')}</p>
  return (
    <>
      <ul className="ac-miss">
        {(all ? mistakes : mistakes.slice(0, MISTAKES_FIRST)).map((mistake, i) => (
          <li key={`${mistake.at}-${i}`}>
            <h3>{mistake.question}</h3>
            <div className="ac-two">
              <div><span>{tt('dash.answerOf', { name: first })}</span><b>{mistake.answer || tt('dash.noAnswer')}</b></div>
              <div><span>{tt('dash.correctAnswer')}</span><b>{mistake.expected}</b></div>
            </div>
          </li>
        ))}
      </ul>
      {!all && mistakes.length > MISTAKES_FIRST && (
        <SbButton variant="link" className="ac-more" onClick={() => setAll(true)}>{tt('dash.allMistakes', { count: mistakes.length })}</SbButton>
      )}
    </>
  )
}

function Assigned({ tt, lang, list, board, student, now }) {
  if (!list.length) return <p className="ac-muted ac-blank">{tt('dash.noneAssigned')}</p>
  return (
    <ul className="ac-due">
      {list.map((one) => {
        const forOne = board.assignments.find(({ id }) => id === one.id)?.studentId
        const who = forOne ? student.first : tt('dash.wholeClass')
        const score = student.entries.find(({ lesson }) => lesson.ref === one.ref)?.score ?? 0
        const state = one.done ? tt('dash.finished', { name: student.first }) : tt('dash.has', { name: student.first, percent: Math.round(score * 100) })
        return <li key={one.id}><b>{titleOf(one.ref, lang)}</b><span className="ac-muted">{dueText(tt, lang, who, one.due, now)}. {state}</span></li>
      })}
    </ul>
  )
}
