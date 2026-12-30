import { useState } from 'react'
import { SbButton, SbTag } from '../ui/sb/index.js'
import { dayName, daysUntil } from '../lib/assignments.js'
import { AskDialog, Bar, Table, titleOf } from './dashboard-parts.jsx'

const allDone = ({ finished, students }) => students > 0 && finished >= students

function Status({ tt, lang, one, now }) {
  if (allDone(one)) return <SbTag tone="mint">{tt('common.done')}</SbTag>
  if (!one.due) return <SbTag>{tt('guide.noDate')}</SbTag>
  const late = daysUntil(one.due, now) < 0
  return <SbTag tone={late ? 'cheek' : 'sun'}>{tt(late ? 'work.wasDue' : 'from.due', { day: dayName(tt, lang, one.due, now) })}</SbTag>
}

// Dashboard: everything that is assigned in the class, and how many finished it.
export default function DashboardAssignments({ tt, lang, board, stats, now, off, act, onAssign }) {
  const [ending, setEnding] = useState(null)
  const [busy, setBusy] = useState(false)
  const nameOf = (id) => (id === null ? tt('dash.wholeClass') : stats.students.find((student) => student.id === id)?.name ?? '')
  // The nearest due date first, as the laptop sends them; finished work at the end.
  const rows = [...board.assignments.filter((one) => !allDone(one)), ...board.assignments.filter(allDone)]

  async function end(one) {
    setBusy(true)
    await act('assignment/end', { id: one.id })
    setBusy(false)
    setEnding(null)
  }

  return (
    <section className="ac-card">
      <div className="ac-head">
        <h2>{tt('work.title')}</h2>
        <SbButton className="is-mini" disabled={off} onClick={() => onAssign({})}>{tt('guide.new')}</SbButton>
      </div>
      {rows.length === 0 ? <p className="ac-none">{tt('dash.noneAssigned')}</p> : (
        <Table
          label={tt('work.title')}
          className="is-assigned"
          columns={[
            { key: 'lesson', label: tt('work.lesson') },
            { key: 'finished', label: tt('work.finished') },
            { key: 'for', label: tt('work.for') },
            { key: 'status', label: tt('work.status') },
            { key: 'action', label: tt('dash.col.action'), hidden: true },
          ]}
        >
          {rows.map((one) => {
            const lesson = titleOf(one.ref, lang)
            const count = tt('work.count', { finished: one.finished, total: one.students })
            const done = allDone(one)
            return (
              <div key={one.id} role="row" className="ac-tr">
                <div role="cell"><b className="ac-name">{lesson}</b></div>
                <div role="cell"><span className="sb-mastery ac-m"><Bar pct={one.students ? Math.round((one.finished / one.students) * 100) : 0} label={tt('work.finished')} text={count} /><b>{count}</b></span></div>
                <div role="cell">{nameOf(one.studentId)}</div>
                <div role="cell"><Status tt={tt} lang={lang} one={one} now={now} /></div>
                <div role="cell">
                  <SbButton variant="ghost" className="is-mini" disabled={off || busy} aria-label={tt(done ? 'dash.remove.name' : 'work.endName', { name: lesson, lesson })} onClick={() => (done ? end(one) : setEnding(one))}>
                    {tt(done ? 'dash.remove' : 'work.end')}
                  </SbButton>
                </div>
              </div>
            )
          })}
        </Table>
      )}
      {ending && (
        <AskDialog
          title={tt('work.endTitle', { lesson: titleOf(ending.ref, lang) })}
          icon="warning"
          busy={busy}
          onClose={() => setEnding(null)}
          actions={(
            <>
              <SbButton full disabled={busy} onClick={() => setEnding(null)}>{tt('work.keep')}</SbButton>
              <SbButton variant="ghost" full disabled={busy} onClick={() => end(ending)}>{tt('work.end')}</SbButton>
            </>
          )}
        >
          <p>{tt('work.endBody')}</p>
        </AskDialog>
      )}
    </section>
  )
}
