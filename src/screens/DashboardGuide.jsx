import { useEffect, useId, useRef, useState } from 'react'
import { SbBuddy, SbButton, SbIcon, SbMessage, SbSheet } from '../ui/sb/index.js'
import { dateOf, daysUntil, DONE_AT, isAssigned, lessonChoices, nextWeekday, NOTE_MAX } from '../lib/assignments.js'
import { topicTitleLocalized } from '../lib/topics.js'

const LESSONS_FIRST = 5

// The panel that gives a lesson to one student or to the whole class.
// start: { studentId, ref }. Without a student it starts with the whole class; without a
// lesson, with the suggested one.
// onSend(body) returns the answer of the laptop, or null when it did not work.
export default function DashboardGuide({ tt, lang, start, lessons, board, stats, now, off, onSend, onClose }) {
  const id = useId()
  const [toClass, setToClass] = useState(!start.studentId)
  const [studentId, setStudentId] = useState(start.studentId ?? '')
  const student = toClass ? null : stats.students.find((one) => one.id === studentId) ?? null
  const chosen = toClass || student // someone to give it to
  const suggested = (one) => (one ? one.next?.lesson.ref : stats.hardest[0]?.lesson.ref) ?? lessons[0].ref
  const [ref, setRef] = useState(() => start.ref ?? suggested(student))
  const [touched, setTouched] = useState(Boolean(start.ref)) // the teacher picked the lesson
  const [due, setDue] = useState(() => nextWeekday(5, now))
  const [note, setNote] = useState('')
  const [all, setAll] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState(null) // 'failed' | 'gone' | 'taken'
  const [sent, setSent] = useState(null) // the lesson that was assigned
  const sending = useRef(false)
  const doneRef = useRef(null)
  const firstRef = useRef(null)
  const endRef = useRef(null)
  const wasSent = useRef(false)

  // The button that was pressed is gone, so the keyboard goes on with what took its place.
  useEffect(() => {
    if (sent) doneRef.current.focus()
    else if (wasSent.current) firstRef.current.focus()
    wasSent.current = Boolean(sent)
  }, [sent])

  // What went wrong stands above the button, which may be at the edge of the screen.
  useEffect(() => {
    if (problem) endRef.current?.scrollIntoView({ block: 'nearest' })
  }, [problem])

  const title = (lesson) => topicTitleLocalized(lesson.ref, lesson.competency, lang)
  const who = student ? student.id : null
  const taken = (one) => Boolean(chosen) && isAssigned(board.assignments, one, who, stats.students)
  const choices = lessonChoices(lessons, { student, hardest: stats.hardest })
  // The lesson that was tapped on another page is always in sight.
  const pinned = choices.filter(({ lesson }) => lesson.ref === start.ref)
  const ordered = [...pinned, ...choices.filter((one) => !pinned.includes(one))]
  const short = ordered.filter(({ lesson }, i) => i < LESSONS_FIRST || lesson.ref === ref)
  const shown = all ? ordered : short
  const more = ordered.length - short.length

  const picked = choices.find(({ lesson }) => lesson.ref === ref)
  const pickedTitle = title(picked.lesson)
  const alreadyThere = problem === 'taken' || taken(ref)
  const reached = student && picked.score !== undefined ? Math.round(picked.score * 100) : 0
  const late = Boolean(due) && daysUntil(due, now) < 0
  const [friday, monday] = [nextWeekday(5, now), nextWeekday(1, now)]

  function choose(nextToClass, nextStudentId = studentId) {
    setToClass(nextToClass)
    setStudentId(nextStudentId)
    setProblem(null)
    // The suggestion follows the student, until the teacher picks a lesson.
    if (!touched) setRef(suggested(nextToClass ? null : stats.students.find((one) => one.id === nextStudentId)))
  }
  function choice({ score, started, lesson }) {
    if (taken(lesson.ref)) return tt('guide.already')
    if (!student) return null
    return started ? tt('guide.now', { percent: Math.round(score * 100) }) : tt('dash.notStarted')
  }

  async function send(e) {
    e.preventDefault()
    if (sending.current) return // tapped twice
    sending.current = true
    setBusy(true)
    setProblem(null)
    const reply = await onSend({ studentId: who, ref, due: due || null, note: note.trim() })
    sending.current = false
    setBusy(false)
    if (reply?.id) setSent({ title: pickedTitle })
    else setProblem(reply?.taken ? 'taken' : reply?.gone ? 'gone' : 'failed')
  }
  function again() {
    const free = choices.find(({ lesson, score }) => !taken(lesson.ref) && Math.round((score ?? 0) * 100) < DONE_AT)
    setRef((free ?? choices[0]).lesson.ref)
    setTouched(true)
    setNote('')
    setSent(null)
  }

  const heading = sent ? tt('guide.sent') : toClass ? tt('guide.class') : student ? tt('dash.guideName', { name: student.first }) : tt('guide.new')
  const back = start.back ? tt('guide.backTo', { name: stats.students.find((one) => one.id === start.studentId)?.first ?? '' }) : tt('common.done')

  return (
    <SbSheet title={heading} closeLabel={tt('home.lessons.close')} className="ac-guide" onClose={() => !busy && onClose()}>
      {sent ? (
        <div ref={doneRef} className="ac-sent" tabIndex={-1}>
          <SbBuddy pose="owl-star" size={220} />
          <h3>{tt('guide.isAssigned', { lesson: sent.title })}</h3>
          <p>{tt(toClass ? 'guide.sentClass' : 'guide.sentOne')}</p>
          <SbButton onClick={onClose}>{back}</SbButton>
          <SbButton variant="link" onClick={again}>{tt('guide.another')}</SbButton>
        </div>
      ) : (
        <form onSubmit={send}>
          <div role="group" aria-labelledby={`${id}-who`}>
            <p className="ac-label" id={`${id}-who`}>{tt('guide.who')}</p>
            <div className="ac-row">
              <button ref={firstRef} type="button" className="ac-chip" aria-pressed={!toClass} onClick={() => choose(false)}>
                {start.studentId ? tt('guide.only', { name: student?.first ?? stats.students.find((one) => one.id === start.studentId)?.first ?? '' }) : tt('guide.one')}
              </button>
              <button type="button" className="ac-chip" aria-pressed={toClass} onClick={() => choose(true)}>{tt('dash.wholeClass')}</button>
              {!toClass && !start.studentId && (
                <span className="ac-pick">
                  <select aria-label={tt('guide.pickStudent')} value={studentId} onChange={(e) => choose(false, e.target.value)}>
                    <option value="" disabled>{tt('guide.pickStudent')}</option>
                    {[...stats.students].sort((a, b) => a.name.localeCompare(b.name)).map((one) => <option key={one.id} value={one.id}>{one.name}</option>)}
                  </select>
                  <SbIcon name="chevron" size={20} />
                </span>
              )}
            </div>
          </div>

          <div role="radiogroup" aria-labelledby={`${id}-lesson`}>
            <p className="ac-label" id={`${id}-lesson`}>{tt('guide.lesson')}</p>
            <div className="ac-opts">
              {shown.map((one) => (
                <label key={one.lesson.ref} className="ac-opt">
                  <input type="radio" className="sr-only" name={`${id}-lesson`} value={one.lesson.ref} checked={one.lesson.ref === ref}
                    onChange={() => { setRef(one.lesson.ref); setTouched(true); setProblem(null) }} />
                  {title(one.lesson)}
                  <span>{choice(one)}</span>
                </label>
              ))}
            </div>
            {more > 0 && (
              <SbButton variant="link" className="ac-more" aria-expanded={all} onClick={() => setAll(!all)}>
                {all ? tt('dash.fewerLessons') : tt(more === 1 ? 'dash.moreLessonsOne' : 'dash.moreLessons', { count: more })}
              </SbButton>
            )}
          </div>

          <div role="group" aria-labelledby={`${id}-due`}>
            <p className="ac-label" id={`${id}-due`}>{tt('guide.due')}</p>
            <div className="ac-row">
              {[['', 'guide.noDate'], [friday, 'guide.friday'], [monday, 'guide.monday']].map(([date, key]) => (
                <button key={key} type="button" className="ac-chip" aria-pressed={due === date} onClick={() => setDue(date)}>{tt(key)}</button>
              ))}
              <input type="date" className="ac-date" aria-label={tt('guide.date')} min={dateOf(now)} value={due}
                aria-invalid={late || undefined} aria-describedby={late ? `${id}-late` : undefined} onChange={(e) => setDue(e.target.value)} />
            </div>
            {late && <p id={`${id}-late`} className="ac-bad"><SbIcon name="info" size={22} />{tt('guide.late')}</p>}
          </div>

          <div>
            <label className="ac-label" htmlFor={`${id}-note`}>{tt('guide.note')} <span className="ac-muted">{tt('guide.optional')}</span></label>
            <textarea id={`${id}-note`} maxLength={NOTE_MAX} aria-describedby={`${id}-left`} value={note} onChange={(e) => setNote(e.target.value)}
              placeholder={student ? tt('guide.exampleOne', { name: student.first }) : tt('guide.exampleClass')} />
            <p id={`${id}-left`} className="ac-help">{tt('guide.left', { count: NOTE_MAX - note.length })}</p>
          </div>

          <div ref={endRef} className="ac-guide-end">
            <div role="status">
              {alreadyThere ? <SbMessage tone="tip">{student ? tt('guide.takenOne', { lesson: pickedTitle, name: student.first }) : tt('guide.takenClass', { lesson: pickedTitle })}</SbMessage>
                : reached >= DONE_AT ? <SbMessage tone="tip">{tt('guide.reached', { name: student.first, percent: reached })}</SbMessage> : null}
            </div>
            {(problem === 'failed' || problem === 'gone') && (
              <SbMessage tone="error" icon={off ? 'wifiOff' : undefined}>
                {problem === 'gone' ? tt('guide.gone') : off ? `${tt('lost.message')} ${tt('dash.lost.do')}` : tt('error.failed')}
              </SbMessage>
            )}
            <SbButton type="submit" full disabled={busy || !chosen || late || alreadyThere}>
              {busy ? tt('account.working') : student ? tt('guide.sendOne', { name: student.first }) : tt(toClass ? 'guide.sendClass' : 'dash.assign')}
            </SbButton>
          </div>
        </form>
      )}
    </SbSheet>
  )
}
