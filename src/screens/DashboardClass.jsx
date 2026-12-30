import { useEffect, useRef, useState } from 'react'
import { SbButton, SbTag } from '../ui/sb/index.js'
import { AskDialog, plural, Table } from './dashboard-parts.jsx'

const ROWS_FIRST = 6

function sharedText(tt, days) {
  if (days === null) return tt('classCard.sharedNever')
  if (days < 2) return tt(days ? 'classCard.sharedYesterday' : 'classCard.sharedToday')
  return tt('dash.sharedDays', { count: days })
}

// Dashboard: who is in the class, who wants to join, and the class code.
// act(route, body) changes something on the laptop; null means it did not work, and then
// the message above the page says why.
export default function DashboardClass({ tt, own, board, stats, off, act, onNewClass }) {
  const [answered, setAnswered] = useState([]) // [{ id, name, result }], kept until the page closes
  const [all, setAll] = useState(false)
  const [ask, setAsk] = useState(null) // { kind: 'pin' | 'remove' | 'code', student }
  const [busy, setBusy] = useState(false)
  const [pin, setPin] = useState(null) // the new PIN, never kept anywhere else

  const done = new Set(answered.map(({ id }) => id))
  const asking = [...board.overview.pending.filter(({ id }) => !done.has(id)), ...answered].sort((a, b) => a.name.localeCompare(b.name))
  const roster = [...stats.students].sort((a, b) => a.name.localeCompare(b.name))
  const rows = all ? roster : roster.slice(0, ROWS_FIRST)

  async function work(route, body) {
    setBusy(true)
    const reply = await act(route, body)
    setBusy(false)
    return reply
  }
  async function answer(student, route, body, result) {
    const reply = await work(route, { studentId: student.id, ...body })
    if (reply && !reply.gone) setAnswered((list) => [...list, { ...student, result }])
  }
  function close() {
    setAsk(null)
    setPin(null)
  }
  async function confirm() {
    const { kind, student } = ask
    if (kind === 'pin') {
      const reply = await work('student/reset-pin', { studentId: student.id })
      if (reply?.pin) return setPin(reply.pin)
    } else if (kind === 'remove') await work('student/remove', { studentId: student.id })
    else await work('class/new-code', { classId: own.id })
    return close()
  }

  return (
    <div className="ac-cols">
      <div className="ac-stack">
        <section className="ac-card">
          <h2>{tt('dash.approval')}</h2>
          {asking.length === 0 ? <p className="ac-muted ac-blank">{tt('dash.noApproval')}</p> : (
            <ul className="ac-ask">
              {asking.map((student) => (
                <Request key={student.id} tt={tt} student={student} off={off || busy}
                  onApprove={() => answer(student, 'student/approve', { guardianAgreed: true }, 'approved')}
                  onDecline={() => answer(student, 'student/decline', {}, 'declined')} />
              ))}
            </ul>
          )}
        </section>

        <section className="ac-card">
          <div className="ac-head">
            <h2>{tt('dash.roster')}</h2>
            {roster.length > 0 && <span className="ac-muted" role="status">{tt('dash.showing', { shown: rows.length, total: roster.length })}</span>}
          </div>
          {roster.length === 0 ? <p className="ac-muted ac-blank">{tt('dash.empty.title')}</p> : (
            <Table
              label={tt('dash.roster')}
              className="is-roster"
              columns={[
                { key: 'name', label: tt('dash.col.name') },
                { key: 'progress', label: tt('dash.col.progress') },
                { key: 'pin', label: tt('dash.col.pin') },
                { key: 'remove', label: tt('dash.remove'), hidden: true },
              ]}
            >
              {rows.map((student) => (
                <div key={student.id} role="row" className="ac-tr">
                  <div role="cell"><b className="ac-name">{student.name}</b></div>
                  <div role="cell" className="ac-muted">{sharedText(tt, student.sharedDays)}</div>
                  <div role="cell"><SbButton variant="link" disabled={off} aria-label={tt('dash.resetPinFor', { name: student.name })} onClick={() => setAsk({ kind: 'pin', student })}>{tt('dash.resetPin')}</SbButton></div>
                  <div role="cell"><SbButton variant="link" className="is-red" disabled={off} aria-label={tt('dash.remove.name', { name: student.name })} onClick={() => setAsk({ kind: 'remove', student })}>{tt('dash.remove')}</SbButton></div>
                </div>
              ))}
            </Table>
          )}
          {rows.length < roster.length && <SbButton variant="ghost" full className="is-mini ac-show-all" onClick={() => setAll(true)}>{tt('dash.showAll', { count: roster.length })}</SbButton>}
        </section>
      </div>

      <aside className="ac-stack ac-side">
        <section className="ac-ticket">
          <div>{tt('account.code')}</div>
          <strong>{own.code}</strong>
          <p>{tt('dash.codeHint')}</p>
          <p><SbButton variant="ghost" className="is-mini" disabled={off} onClick={() => setAsk({ kind: 'code' })}>{tt('dash.newCode')}</SbButton></p>
        </section>
        <section className="ac-hint">
          <h2>{tt('dash.kept')}</h2>
          <p>{tt('dash.keptBody')}</p>
        </section>
        <SbButton variant="link" className="ac-another" disabled={off} onClick={onNewClass}>{tt('dash.anotherClass')}</SbButton>
      </aside>

      {ask && (pin
        ? <NewPin tt={tt} name={ask.student.first} pin={pin} onDone={close} />
        : <Confirm tt={tt} ask={ask} code={own.code} busy={busy} off={off} onClose={close} onConfirm={confirm} />)}
    </div>
  )
}

function Request({ tt, student, off, onApprove, onDecline }) {
  const [agreed, setAgreed] = useState(false)
  const tagRef = useRef(null)
  const { name, result } = student
  // The buttons are gone, so the focus moves to what took their place.
  useEffect(() => { if (result && document.activeElement === document.body) tagRef.current?.focus() }, [result])
  return (
    <li>
      <div>
        <b className="ac-name">{name}</b>
        {!result && <label><input type="checkbox" checked={agreed} disabled={off} onChange={(e) => setAgreed(e.target.checked)} />{tt('dash.agreed')}</label>}
      </div>
      {result ? (
        <span ref={tagRef} tabIndex={-1} role="status"><SbTag tone={result === 'approved' ? 'mint' : 'sand'}>{tt(`dash.${result}`)}</SbTag></span>
      ) : (
        <div className="ac-row">
          <SbButton className="is-mini" disabled={off || !agreed} aria-label={tt('dash.approveName', { name })} onClick={onApprove}>{tt('dash.approve')}</SbButton>
          <SbButton variant="ghost" className="is-mini" disabled={off} aria-label={tt('dash.declineName', { name })} onClick={onDecline}>{tt('dash.decline')}</SbButton>
        </div>
      )}
    </li>
  )
}

function Confirm({ tt, ask, code, busy, off, onClose, onConfirm }) {
  const name = ask.student?.first
  const text = {
    pin: ['dash.reset.title', 'dash.reset.body', 'common.cancel', 'dash.resetPin'],
    remove: ['dash.remove.title', 'dash.remove.body', 'dash.remove.keep', 'dash.remove'],
    code: ['dash.newCode.title', 'dash.newCode.body', 'dash.newCode.keep', 'dash.newCode'],
  }[ask.kind]
  const vars = { name: ask.kind === 'remove' ? ask.student.name : name, code }
  return (
    <AskDialog
      title={tt(text[0], vars)}
      icon="warning"
      busy={busy}
      onClose={onClose}
      actions={(
        <>
          <SbButton variant={ask.kind === 'remove' ? 'primary' : 'ghost'} full disabled={busy} onClick={onClose}>{tt(text[2], { name })}</SbButton>
          <SbButton variant={ask.kind === 'remove' ? 'ghost-danger' : 'primary'} full disabled={busy || off} onClick={onConfirm}>{busy ? tt('account.working') : tt(text[3])}</SbButton>
        </>
      )}
    >
      <p>{tt(text[1], vars)}</p>
    </AskDialog>
  )
}

// Closes only with its button: the PIN cannot be shown a second time.
function NewPin({ tt, name, pin, onDone }) {
  return (
    <AskDialog title={tt('dash.pin.title', { name })} busy actions={<SbButton full onClick={onDone}>{tt('dash.pin.done')}</SbButton>}>
      <strong className="ac-pin">{pin}</strong>
      <p>{tt('dash.pin.body', { name })}</p>
    </AskDialog>
  )
}
