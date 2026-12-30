import { useState } from 'react'
import { SbButton, SbIcon, SbMasteryMeter } from '../ui/sb/index.js'
import { dueSoon, filterStudents } from '../lib/class-stats.js'
import { topicTitleLocalized } from '../lib/topics.js'
import { agoText, Bar, Board, dueText, plural, Table, titleOf } from './dashboard-parts.jsx'

const FILTERS = ['all', 'help', 'ok']

// Dashboard: every student of the class.
export default function DashboardOverview({ tt, lang, board, stats, now, off, onStudent, onAssign, onAssignments }) {
  const [show, setShow] = useState('all')
  const [query, setQuery] = useState('')
  const title = (lesson) => topicTitleLocalized(lesson.ref, lesson.competency, lang)
  const total = stats.students.length
  const rows = filterStudents(stats.students, { show, query })
  const due = dueSoon(board.assignments, now)
  const nameOf = (id) => stats.students.find((student) => student.id === id)?.name ?? tt('dash.wholeClass')

  return (
    <>
      <div className="ac-top">
        <Board title={tt('dash.classMastery')} pct={stats.pct} note={tt('dash.fromStarted')}>
          <ul>
            <li><b>{total}</b>{plural(tt, 'dash.studentCount', total)}</li>
            <li><b>{stats.active}</b>{tt('dash.active')}</li>
            <li><b>{stats.needHelp}</b>{plural(tt, 'dash.needHelp', stats.needHelp)}</li>
          </ul>
        </Board>
        <section className="ac-help-first" aria-labelledby="dash-help">
          <h2 id="dash-help">{tt('dash.helpFirst')}</h2>
          {stats.first.length === 0 && <p className="ac-calm">{tt('dash.noHelp')}</p>}
          <ul className="ac-urgent">
            {stats.first.map((student) => (
              <li key={student.id}>
                <h3><button type="button" onClick={() => onStudent(student.id)}>{student.name}</button></h3>
                <p>
                  {tt(`dash.why.${student.help}`, { percent: student.pct, count: student.quietDays })}
                  {student.next && <><br />{tt('dash.try')} <b>{title(student.next.lesson)}</b></>}
                </p>
                <SbMasteryMeter className="ac-m" score={student.mastery} label={tt('dash.mastery')} />
                <SbButton full className="is-mini" disabled={off} onClick={() => onAssign({ studentId: student.id })}>{tt('dash.guideName', { name: student.first })}</SbButton>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="ac-cols">
        <section className="ac-card" aria-labelledby="dash-all">
          <div className="ac-head">
            <h2 id="dash-all">{tt('dash.allStudents')}</h2>
            <span className="ac-muted" role="status">{tt(total === 1 ? 'dash.shownOne' : 'dash.shown', { shown: rows.length, total })}</span>
          </div>
          <div className="ac-tools">
            <div className="ac-chips" role="group" aria-label={tt('dash.filter')}>
              {FILTERS.map((key) => (
                <button key={key} type="button" className="ac-chip" aria-pressed={show === key} onClick={() => setShow(key)}>{tt(`dash.filter.${key}`)}</button>
              ))}
            </div>
            <div className="ac-input ac-find">
              <SbIcon name="search" size={22} />
              <input type="search" aria-label={tt('dash.find')} placeholder={tt('dash.find')} value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
          </div>
          {rows.length === 0 ? (
            <p className="ac-none"><b>{tt('dash.noMatch')}</b> {tt('dash.noMatchHint')}</p>
          ) : (
            <Table
              label={tt('dash.allStudents')}
              className="is-students"
              columns={[
                { key: 'name', label: tt('dash.col.student') },
                { key: 'mastery', label: tt('dash.mastery') },
                { key: 'hardest', label: tt('dash.col.hardest') },
                { key: 'active', label: tt('dash.col.lastActive') },
                { key: 'action', label: tt('dash.col.action'), hidden: true },
              ]}
            >
              {rows.map((student) => (
                <div key={student.id} role="row" className="ac-tr">
                  <div role="cell"><button type="button" className="ac-name" onClick={() => onStudent(student.id)}>{student.name}</button></div>
                  <div role="cell"><SbMasteryMeter className="ac-m" score={student.mastery} label={tt('dash.mastery')} /></div>
                  <div role="cell">{student.lowest ? `${title(student.lowest.lesson)}, ${Math.round(student.lowest.score * 100)}%` : tt('dash.notStarted')}</div>
                  <div role="cell">{agoText(tt, 'dash.ago', student.quietDays)}</div>
                  <div role="cell"><SbButton variant="ghost" className="is-mini" disabled={off} aria-label={tt('dash.guideName', { name: student.name })} onClick={() => onAssign({ studentId: student.id })}>{tt('dash.guide')}</SbButton></div>
                </div>
              ))}
            </Table>
          )}
        </section>

        <aside className="ac-stack ac-side">
          <section className="ac-card">
            <h2>{tt('dash.hardest')}</h2>
            {stats.hardest.length === 0 ? <p className="ac-muted ac-blank">{tt('dash.hardestNone')}</p> : (
              <ul className="ac-bars">
                {stats.hardest.map(({ lesson, pct }) => (
                  <li key={lesson.ref}><span>{title(lesson)}<b>{pct}%</b></span><Bar pct={pct} label={title(lesson)} /></li>
                ))}
              </ul>
            )}
            <SbButton variant="ghost" full className="is-mini" disabled={off} onClick={() => onAssign({})}>{tt('dash.guideClass')}</SbButton>
          </section>
          <section className="ac-card">
            <div className="ac-head">
              <h2>{tt('dash.dueSoon')}</h2>
              <SbButton variant="link" onClick={onAssignments}>{tt('dash.seeAll')}</SbButton>
            </div>
            {due.length === 0 ? <p className="ac-muted ac-blank">{tt('dash.noneAssigned')}</p> : (
              <ul className="ac-due">
                {due.map((one) => (
                  <li key={one.id}><b>{titleOf(one.ref, lang)}</b><span className="ac-muted">{dueText(tt, lang, nameOf(one.studentId), one.due, now)}</span></li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </>
  )
}
