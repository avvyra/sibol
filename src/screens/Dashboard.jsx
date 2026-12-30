import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import gaboHead from '../assets/gabo/gabo-head.webp'
import { SbBuddy, SbButton, SbIcon, SbMessage } from '../ui/sb/index.js'
import { classSync } from '../lib/class-sync.js'
import { DONE_AT } from '../lib/assignments.js'
import { classStats } from '../lib/class-stats.js'
import { loadContentByGrade } from '../lib/content.js'
import { makeT } from '../lib/i18n.js'
import { Band, plural, whenText } from './dashboard-parts.jsx'
import DashboardAssignments from './DashboardAssignments.jsx'
import DashboardClass from './DashboardClass.jsx'
import DashboardGuide from './DashboardGuide.jsx'
import DashboardOverview from './DashboardOverview.jsx'
import DashboardStudent from './DashboardStudent.jsx'
import './Dashboard.css'

const REFRESH_MS = 30_000
const CLOSED = Infinity // the dashboard is closed: an answer that comes now is for nobody
const NAV = [
  { key: 'students', icon: 'people' },
  { key: 'assignments', icon: 'clipboard' },
  { key: 'class', icon: 'house' },
]

// The classes of the teacher as the laptop last sent them. They stay on the screen, and
// on this device until the teacher logs out, when the laptop is gone.
// data: { classes, classId, boards: { [classId]: { overview, assignments, loadedAt, details } } }
// problem: null | 'lost' (the laptop was not found) | 'failed'
function useClassroom({ start, online, onSignedOut }) {
  const [data, setData] = useState(null)
  const [problem, setProblem] = useState(null)
  const [trying, setTrying] = useState(true)
  const latest = useRef(0) // only the newest answer counts
  const classId = useRef(start)
  const dataRef = useRef(null)

  const update = useCallback((next) => {
    dataRef.current = next
    setData(next)
    classSync.saveBoard(next).catch(() => {}) // without storage it works until the app closes
  }, [])

  const failed = useCallback((error) => {
    if (latest.current === CLOSED) return
    if (error?.code === 'signed_out') onSignedOut()
    else setProblem(error?.code === 'unreachable' ? 'lost' : 'failed')
  }, [])

  const refresh = useCallback(async () => {
    const run = ++latest.current
    const wanted = classId.current
    setTrying(true)
    try {
      const { classes } = await classSync.askAsTeacher('class/list')
      const id = classes.find((own) => own.id === wanted)?.id ?? classes[0]?.id ?? null
      // The name of the class is known now, while its numbers are still on their way.
      if (run === latest.current && !dataRef.current?.boards[id]) {
        classId.current = id
        dataRef.current = { classes, classId: id, boards: dataRef.current?.boards ?? {} }
        setData(dataRef.current)
      }
      const [overview, assigned] = id === null ? [] : await Promise.all([
        classSync.askAsTeacher('class/overview', { classId: id }),
        classSync.askAsTeacher('assignment/list', { classId: id }),
      ])
      if (run !== latest.current) return
      const boards = Object.fromEntries(classes.flatMap((own) => (dataRef.current?.boards[own.id] ? [[own.id, dataRef.current.boards[own.id]]] : [])))
      if (id !== null) {
        const known = new Set(overview.students.map((student) => student.id))
        const details = Object.fromEntries(Object.entries(boards[id]?.details ?? {}).filter(([student]) => known.has(student)))
        boards[id] = { overview, assignments: assigned.assignments, loadedAt: Date.now(), details }
      }
      classId.current = id
      update({ classes, classId: id, boards })
      setProblem(null)
    } catch (error) {
      if (run === latest.current) failed(error)
    } finally {
      if (run === latest.current) setTrying(false)
    }
  }, [])

  // The saved copy first, so there is something to see while the laptop answers.
  useEffect(() => {
    let left = false
    latest.current = 0
    classSync.loadBoard().catch(() => null).then((saved) => {
      if (left) return
      if (saved) {
        classId.current ??= saved.classId
        if (!saved.classes.some(({ id }) => id === classId.current)) saved = { ...saved, classId: null }
        dataRef.current = { ...saved, classId: classId.current }
        setData(dataRef.current)
      }
      refresh()
    })
    return () => {
      left = true
      latest.current = CLOSED
    }
  }, [])

  // New requests to join and new answers appear by themselves.
  useEffect(() => {
    const look = () => !document.hidden && refresh()
    const timer = setInterval(look, REFRESH_MS)
    document.addEventListener('visibilitychange', look)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', look)
    }
  }, [])
  const wasOnline = useRef(online)
  useEffect(() => {
    if (wasOnline.current !== online) refresh()
    wasOnline.current = online
  }, [online])

  const pickClass = useCallback((id) => {
    classId.current = id
    update({ ...dataRef.current, classId: id })
    refresh()
  }, [])

  // The details of one student. Returns false when the student is not in the class anymore.
  const openStudent = useCallback(async (studentId) => {
    const own = classId.current
    try {
      const detail = await classSync.askAsTeacher('class/student', { studentId })
      const board = dataRef.current?.boards[own]
      if (latest.current === CLOSED || !board) return true
      update({ ...dataRef.current, boards: { ...dataRef.current.boards, [own]: { ...board, details: { ...board.details, [studentId]: detail } } } })
      return true
    } catch (error) {
      if (error?.code === 'not_found' || error?.code === 'pending') return false
      failed(error)
      return true
    }
  }, [])

  // Changes something on the laptop. Returns its answer, or null when it did not work.
  // { gone: true } or { taken: true } (already assigned) when another device was faster;
  // then only the list has to be read again.
  const act = useCallback(async (route, body) => {
    try {
      const reply = await classSync.askAsTeacher(route, body)
      refresh()
      return reply
    } catch (error) {
      if (error?.code === 'not_found' || error?.code === 'already_approved') {
        refresh()
        return { gone: true }
      }
      if (error?.code === 'already_assigned') {
        refresh()
        return { taken: true }
      }
      failed(error)
      return null
    }
  }, [])

  return { data, problem, trying, refresh, pickClass, openStudent, act }
}

function greeting() {
  const hour = new Date().getHours()
  return hour < 12 ? 'dash.morning' : hour < 18 ? 'dash.afternoon' : 'dash.evening'
}

// The teacher dashboard: students, one student, assignments and the class.
// start: the class to open first. onNewClass, onSignedOut (the login ended) and
// onLoggedOut leave it.
export default function Dashboard({ lang, start = null, online, onNewClass, onSignedOut, onLoggedOut }) {
  const tt = makeT(lang)
  const { data, problem, trying, refresh, pickClass, openStudent, act } = useClassroom({ start, online, onSignedOut })
  const [name] = useState(() => classSync.account()?.name ?? '') // stays while logging out
  const [page, setPage] = useState('students') // 'students' | 'assignments' | 'class' | { student: id }
  const [guide, setGuide] = useState(null) // the open Guide panel: { studentId, ref, back }
  const [lessons, setLessons] = useState(null) // { grade, list }; no list when it did not open
  const pageRef = useRef(null)
  const listTop = useRef(0) // where the student list was, for the way back

  const own = data?.classes.find(({ id }) => id === data.classId) ?? null
  const board = own ? data.boards[own.id] : null
  const grade = own?.grade
  useEffect(() => {
    let left = false
    if (grade) loadContentByGrade(grade).catch(() => null).then((list) => !left && setLessons({ grade, list }))
    return () => { left = true }
  }, [grade])

  // The clock of the laptop, which goes on while the laptop is away.
  const now = board ? Date.now() + (board.overview.now - board.loadedAt) : Date.now()
  const today = new Date(now).toDateString()
  const list = lessons?.grade === grade ? lessons?.list : null
  const noLessons = Boolean(lessons) && lessons.grade === grade && !list
  const stats = useMemo(() => (board && list ? classStats(board.overview.students, list, now) : null), [board, list, today])

  const studentId = page.student
  const student = stats?.students.find(({ id }) => id === studentId)
  useEffect(() => {
    if (!studentId) return undefined
    let left = false
    openStudent(studentId).then((found) => {
      if (left || found) return
      setPage('students')
      refresh()
    })
    return () => { left = true }
  }, [studentId, board?.loadedAt])

  function go(next) {
    if (page === 'students') listTop.current = pageRef.current.scrollTop
    setPage(next)
  }
  useLayoutEffect(() => {
    pageRef.current.scrollTop = page === 'students' ? listTop.current : 0
  }, [page])

  // When it did not work, the message is at the top.
  async function change(route, body) {
    const reply = await act(route, body)
    if (!reply) pageRef.current?.scrollTo({ top: 0 })
    return reply
  }

  async function logOut() {
    await classSync.logOutTeacher()
    onLoggedOut()
  }

  const lost = problem === 'lost'
  const current = typeof page === 'string' ? page : 'students'
  const noClass = data?.classes.length === 0
  const shared = { tt, lang, own, board, stats, now, off: lost }
  const className = own && tt('class.gradeSection', own)

  const picker = data?.classes.length > 1 && (
    <label className="ac-pick">
      <span className="sr-only">{tt('dash.pickClass')}</span>
      <select value={own?.id ?? ''} onChange={(e) => { listTop.current = 0; pickClass(data.classes.find(({ id }) => String(id) === e.target.value).id) }}>
        {data.classes.map((one) => <option key={one.id} value={one.id}>{tt('class.gradeSection', one)}</option>)}
      </select>
      <SbIcon name="chevron" size={20} />
    </label>
  )
  // The class, unless the picker already shows it, and what else there is to say.
  const line = (...parts) => [picker ? null : className, ...parts].filter(Boolean).join(' · ')

  const when = board && whenText(tt, lang, board.loadedAt)
  // A lesson file that failed stays failed until the app loads again (lib/content.js).
  const problemNote = noLessons ? (
    <SbMessage tone="error" action={<SbButton className="is-mini" onClick={() => window.location.reload()}>{tt('lost.retry')}</SbButton>}>{tt('error.failed')}</SbMessage>
  ) : problem && (
    <SbMessage
      tone="error"
      icon={lost ? 'wifiOff' : undefined}
      title={lost ? tt('lost.message') : undefined}
      action={<SbButton className="is-mini" disabled={trying} onClick={refresh}>{tt('lost.retry')}</SbButton>}
    >
      {lost ? `${board ? `${seeing(tt, board.loadedAt, when)} ` : ''}${tt('dash.lost.do')}` : tt('error.failed')}
    </SbMessage>
  )

  // One key for each page of the menu, so the title keeps its place, and the class picker
  // its focus, while the content below it changes.
  function view() {
    const hello = tt(greeting(), { name })
    if (noClass) {
      return (
        <Page key="students" tone="sun" title={tt('dash.welcome', { name })} pose={lost ? 'owl-think' : 'owl-wave'} note={problemNote}>
          <Nothing title={tt('teacher.noClass')} text={tt('dash.noClass.body')}>
            <SbButton disabled={lost} onClick={onNewClass}>{tt('teacher.classSubmit')}</SbButton>
          </Nothing>
        </Page>
      )
    }
    if (!stats) {
      return (
        <Page key={current} tone={{ class: 'mint', assignments: 'cheek' }[page] ?? 'sun'} title={hello} pose={problemNote ? 'owl-think' : 'owl-read'} picker={picker} line={line()} note={problemNote}>
          {!problemNote && <Waiting tt={tt} />}
        </Page>
      )
    }
    if (page === 'class') {
      const waiting = board.overview.pending.length
      const count = plural(tt, 'dash.students', stats.students.length)
      return (
        <Page key="class" tone="mint" title={className} pose={lost ? 'owl-think' : 'owl-wave'} note={problemNote}
          picker={picker} line={[count, waiting > 0 && tt('dash.waiting', { count: waiting })].filter(Boolean).join(' · ')}>
          <DashboardClass key={own.id} {...shared} act={change} onNewClass={onNewClass} />
        </Page>
      )
    }
    if (page === 'assignments') {
      return (
        <Page key="assignments" tone="cheek" title={tt('work.heading')} pose={lost ? 'owl-think' : 'owl-board'} note={problemNote}
          picker={picker} line={tt('work.rule', { goal: DONE_AT })}>
          <DashboardAssignments key={own.id} {...shared} act={change} onAssign={setGuide} />
        </Page>
      )
    }
    if (student) {
      return (
        <DashboardStudent key={student.id} {...shared} student={student} detail={board.details[student.id]} className={className} note={problemNote}
          onBack={() => go('students')} onAssign={setGuide} />
      )
    }
    if (!stats.students.length) {
      const waiting = board.overview.pending.length
      return (
        <Page key="students" tone="sun" title={tt('dash.welcome', { name })} pose={lost ? 'owl-think' : 'owl-wave'} note={problemNote}
          picker={picker} line={line(waiting > 0 && tt('dash.waiting', { count: waiting }))}>
          <Nothing title={tt('dash.empty.title')} text={tt('dash.empty.body')}>
            <strong>{own.code}</strong>
            <SbButton onClick={() => go('class')}>{tt('dash.goClass')}</SbButton>
          </Nothing>
        </Page>
      )
    }
    return (
      <Page key="students" tone="sun" title={hello} pose={lost ? 'owl-think' : 'owl-wave'} note={problemNote}
        picker={picker} line={line(tt(problem ? 'dash.lastUpdated' : 'dash.updated', { when }))}>
        <DashboardOverview key={own.id} {...shared} onStudent={(id) => go({ student: id })} onAssign={setGuide} onAssignments={() => go('assignments')} />
      </Page>
    )
  }

  return (
    <div ref={pageRef} className="sb-page ac-dash">
      <header className="ac-bar">
        <span className="ac-brand"><img src={gaboHead} alt="" />SIBOL</span>
        <nav className="ac-nav" aria-label={tt('dash.nav.label')}>
          {NAV.map(({ key, icon }) => (
            <button key={key} type="button" aria-current={key === current ? 'page' : undefined} onClick={() => go(key)}>
              <SbIcon name={icon} size={22} />{tt(`dash.nav.${key}`)}
            </button>
          ))}
        </nav>
        <div className="ac-bar-end">
          <span className={`ac-link ${lost ? 'is-off' : ''}`} role="status"><i aria-hidden="true" />{tt(lost ? 'dash.notFound' : 'dash.connected')}</span>
          <SbButton variant="link" onClick={logOut}>{tt('account.logout')}</SbButton>
        </div>
      </header>
      {view()}
      {guide && stats && (
        <DashboardGuide {...shared} start={guide} lessons={list} onSend={(body) => act('assignment/create', { classId: own.id, ...body })} onClose={() => setGuide(null)} />
      )}
    </div>
  )
}

function seeing(tt, loadedAt, when) {
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  return new Date(loadedAt).toDateString() === yesterday.toDateString() ? tt('dash.lost.yesterday') : tt('dash.lost.when', { when })
}

// line: the text under the title. With more than one class, the picker stands before it.
function Page({ tone, title, pose, picker, line, note, children }) {
  return (
    <main className={`ac-view is-${tone}`}>
      <Band title={title} pose={pose}>{(picker || line) && <p className={picker ? 'has-pick' : undefined}>{picker}{picker ? <span>{line}</span> : line}</p>}</Band>
      <div className="ac-main">
        {note}
        {children}
      </div>
    </main>
  )
}

function Nothing({ title, text, children }) {
  return (
    <section className="ac-card ac-nothing">
      <SbBuddy pose="owl-teach" size={260} />
      <div className="ac-stack">
        <h2>{title}</h2>
        <p>{text}</p>
        <div className="ac-code">{children}</div>
      </div>
    </section>
  )
}

function Waiting({ tt }) {
  return (
    <>
      <p className="ac-getting" role="status">{tt('dash.loading')}</p>
      <div className="ac-top" aria-hidden="true"><div className="ac-wait" /><div className="ac-wait" /></div>
      <div className="ac-cols" aria-hidden="true"><div className="ac-wait is-tall" /><div className="ac-wait is-tall" /></div>
    </>
  )
}
