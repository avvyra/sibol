import { useEffect, useState, useSyncExternalStore } from 'react'
import { SbBuddy, SbButton, SbIcon, SbMessage } from '../ui/sb/index.js'
import { makeT } from '../lib/i18n.js'
import { askClassroom } from '../lib/classroom.js'
import { classSync } from '../lib/class-sync.js'
import { AcError, AcField, AcLost, AcPage, AcSubmit, useSend } from './account-parts.jsx'
import AccountTeacher from './AccountTeacher.jsx'

const CHECK_MS = 15_000

// "Who is using SIBOL?" and everything after it: students log in, join and wait for
// approval here; teachers have AccountTeacher.jsx.
// start: the first page. onBack leaves these pages, onDashboard is for teachers, onLearn goes on without an account,
// onStudent(askMode) opens the lessons, and onSwitched runs when another learner's
// progress was put in place.
export default function Account({ lang, start = 'role', onBack, onDashboard, onLearn, onSwitched, onStudent }) {
  const tt = makeT(lang)
  const [page, setPage] = useState(start)
  const [askMode, setAskMode] = useState(false)

  async function enter(reply, bring) {
    const mode = await classSync.startStudent({ ...reply, bring })
    await onSwitched()
    classSync.share({ restore: true })
    if (reply.student.status === 'approved') return onStudent(mode)
    setAskMode(mode)
    setPage('waiting')
  }

  if (page.startsWith('teacher')) return <AccountTeacher tt={tt} start={page} onBack={() => setPage('role')} onDashboard={onDashboard} />
  if (page === 'login') {
    return <StudentLogin key="login" tt={tt} onBack={start === 'login' ? onBack : () => setPage('role')} onJoin={() => setPage('join')} onLearn={onLearn} onEnter={enter} />
  }
  if (page === 'join') {
    return <StudentJoin key="join" tt={tt} fromProfile={start === 'join'} onBack={start === 'join' ? onBack : () => setPage('login')} onLogin={() => setPage('login')} onLearn={onLearn} onEnter={enter} />
  }
  if (page === 'waiting') {
    return <Waiting key="waiting" tt={tt} onBack={start === 'waiting' ? onBack : () => onStudent(askMode)} onStart={() => onStudent(askMode)} />
  }

  return (
    <AcPage key="role" tt={tt} sprout title={tt('role.title')} say={tt('role.say')} pose="wave" onBack={onBack}>
      <div className="ac-form">
        <div className="ac-roles">
          <button type="button" className="ac-role is-student" onClick={() => setPage('login')}>
            <span><b>{tt('role.student')}</b><SbIcon name="arrowRight" size={22} /></span>
            <SbBuddy pose="celebrate" size={174} />
          </button>
          <button type="button" className="ac-role is-teacher" onClick={() => setPage('teacher-login')}>
            <span><b>{tt('role.teacher')}</b><SbIcon name="arrowRight" size={22} /></span>
            <SbBuddy pose="owl-teach" size={174} />
          </button>
        </div>
        <div className="ac-end">
          <SbButton variant="ghost" full onClick={onLearn}>{tt('role.noAccount')}</SbButton>
          <p className="ac-help text-center">{tt('role.noAccountHint')}</p>
        </div>
      </div>
    </AcPage>
  )
}

function StudentLogin({ tt, onBack, onJoin, onLearn, onEnter }) {
  const account = classSync.account() // only after a login that ended
  const [code, setCode] = useState('')
  const [name, setName] = useState(account?.name ?? '')
  const [pin, setPin] = useState('')
  const form = useSend({ tt, errors: { wrong_login: ['pin', 'login.wrong'] }, other: 'pin' })
  const wrong = form.error?.code === 'wrong_login'
  const submit = () => form.send(async () => onEnter(await askClassroom('student/login', { code, name, pin })))

  if (form.lost) return <AcLost tt={tt} sending={form.sending} onRetry={submit} onBack={form.leaveLost} onLearn={account ? undefined : onLearn} />
  return (
    <AcPage tt={tt} title={tt(wrong ? 'login.wrongTitle' : 'login.title')} say={tt(wrong ? 'login.wrongSay' : 'login.say')} pose={wrong ? 'idea' : 'wave'} ready="idea" onBack={onBack}>
      <form className="ac-form" noValidate onSubmit={(e) => { e.preventDefault(); submit() }}>
        <AcField tt={tt} kind="code" icon="house" label={tt('account.code')} placeholder={tt('account.codeFrom')} error={form.errorOf('code')} value={code} onValue={setCode} />
        <AcField tt={tt} icon="person" label={tt('account.name')} placeholder={tt('account.nameSame')} maxLength={40} autoComplete="username" autoCapitalize="words" error={form.errorOf('name')} value={name} onValue={setName} />
        <AcField tt={tt} kind="pin" icon="lock" secret reveal label={tt('account.pin')} help={tt('account.pinForgot')} autoComplete="current-password" error={form.errorOf('pin')} value={pin} onValue={setPin} />
        <div className="ac-end">
          <AcSubmit tt={tt} sending={form.sending} disabled={code.length < 6 || !name.trim() || pin.length < 4}>{tt('account.login')}</AcSubmit>
          <p className="ac-or">{tt('login.new')} <SbButton variant="link" onClick={onJoin}>{tt('login.join')}</SbButton></p>
        </div>
      </form>
    </AcPage>
  )
}

function StudentJoin({ tt, fromProfile, onBack, onLogin, onLearn, onEnter }) {
  const account = classSync.account() // only after a login that ended
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [pin, setPin] = useState('')
  const [again, setAgain] = useState('')
  const [lessons, setLessons] = useState(0)
  // After a login that ended, the progress here belongs to that student. Moving it into
  // a new account has to be a choice then.
  const [bring, setBring] = useState(!account)
  const form = useSend({ tt, errors: { wrong_code: ['code', 'join.wrongCode'], name_taken: ['name', 'join.nameTaken'] }, other: 'pin' })
  const differ = again.length === 4 && pin !== again
  const submit = () => form.send(async () => onEnter(await askClassroom('student/join', { code, name, pin }), bring))
  useEffect(() => { classSync.countLessons().then(setLessons, () => {}) }, [])

  if (form.lost) return <AcLost tt={tt} sending={form.sending} onRetry={submit} onBack={form.leaveLost} onLearn={account ? undefined : onLearn} />
  const loginLink = <SbButton variant="link" onClick={onLogin}>{tt('account.login')}</SbButton>
  return (
    <AcPage tt={tt} tone="mint" title={tt('join.title')} say={tt('join.say')} pose="point" ready="idea" onBack={onBack}>
      <form className="ac-form" noValidate onSubmit={(e) => { e.preventDefault(); submit() }}>
        <AcField tt={tt} kind="code" icon="house" label={tt('account.code')} placeholder={tt('account.codeShape')} error={form.errorOf('code')} value={code} onValue={setCode} />
        <AcField tt={tt} icon="person" label={tt('account.fullName')} placeholder={tt('account.fullNameHint')} maxLength={40} autoComplete="name" autoCapitalize="words" error={form.errorOf('name')} value={name} onValue={setName} />
        <div className="ac-pair">
          <AcField tt={tt} kind="pin" icon="lock" secret label={tt('account.pinNew')} autoComplete="new-password" value={pin} onValue={setPin} />
          <AcField tt={tt} kind="pin" icon="lock" secret label={tt('account.pinAgain')} autoComplete="new-password" bad={differ} value={again} onValue={setAgain} />
        </div>
        {differ && <AcError>{tt('account.pinDiffer')}</AcError>}
        {form.errorOf('pin') && <AcError>{form.errorOf('pin')}</AcError>}
        {lessons > 0 && (
          <label className="ac-check">
            <input type="checkbox" checked={bring} onChange={(e) => setBring(e.target.checked)} />
            <span><b>{tt('join.bring')}</b>{tt(lessons === 1 ? 'join.bringOne' : 'join.bringMany', { count: lessons })}</span>
          </label>
        )}
        <div className="ac-end">
          <AcSubmit tt={tt} sending={form.sending} disabled={code.length < 6 || !name.trim() || pin.length < 4 || pin !== again}>{tt('join.submit')}</AcSubmit>
          {(fromProfile || form.error?.code === 'name_taken') && <p className="ac-or">{tt('join.have')} {loginLink}</p>}
        </div>
      </form>
    </AcPage>
  )
}

function Waiting({ tt, onBack, onStart }) {
  const account = useSyncExternalStore(classSync.subscribe, classSync.account)
  const approved = account?.status === 'approved'
  const done = approved || !account || account.ended

  useEffect(() => {
    if (done) return undefined
    classSync.checkApproval()
    const timer = setInterval(() => !document.hidden && classSync.checkApproval(), CHECK_MS)
    return () => clearInterval(timer)
  }, [done])

  if (!account) return null
  const { grade, section, teacher, name, ended } = account
  const steps = [
    { icon: 'check', state: 'is-done', title: 'waiting.asked', note: 'waiting.askedNote' },
    { icon: approved ? 'check' : 'clock', state: approved ? 'is-done' : 'is-now', title: 'waiting.checks', note: approved ? null : 'waiting.checksNote' },
    { icon: 'book', state: approved ? 'is-now' : '', title: 'waiting.shared', note: 'waiting.sharedNote' },
  ]
  return (
    <AcPage tt={tt} tone="sky" title={tt(approved ? 'waiting.inTitle' : 'waiting.title')} say={tt(approved ? 'waiting.inSay' : 'waiting.say', { teacher })} pose={approved ? 'celebrate' : 'idle'} onBack={onBack}>
      <div className="ac-form">
        <div className="ac-ticket is-name">
          <div>{tt('class.gradeSection', { grade, section })}</div>
          <strong>{name}</strong>
          <p>{teacher}</p>
        </div>
        {ended ? (
          <SbMessage tone="error">{tt('classCard.ended')}</SbMessage>
        ) : (
          <ol className="ac-steps">
            {steps.map((step) => (
              <li key={step.title} className={step.state}>
                <i><SbIcon name={step.icon} size={22} /></i>
                <div><b>{tt(step.title)}</b>{step.note && <span className="ac-muted">{tt(step.note)}</span>}</div>
              </li>
            ))}
          </ol>
        )}
        <span className="sr-only" role="status">{approved ? tt('waiting.inSay', { teacher }) : ''}</span>
        <div className="ac-end">
          <SbButton variant="sun" full iconEnd="arrowRight" onClick={onStart}>{tt('waiting.start')}</SbButton>
        </div>
      </div>
    </AcPage>
  )
}
