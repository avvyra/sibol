import { useEffect, useState } from 'react'
import { SbButton } from '../ui/sb/index.js'
import { GRADES } from '../lib/grades.js'
import { askClassroom } from '../lib/classroom.js'
import { classSync } from '../lib/class-sync.js'
import { AcField, AcLost, AcPage, AcSubmit, useSend } from './account-parts.jsx'
import './Setup.css' // the grade cards

const GRADE_TONE = ['sun', 'cheek', 'mint']
const isEmail = (value) => /.+@.+\..+/.test(value.trim())

// Teachers log in, register and make a class.
// onBack goes to "Who is using SIBOL?", onDashboard(classId) opens the dashboard.
// pages: 'teacher-login' | 'teacher-register' | 'teacher-class' | 'teacher-ready'
export default function AccountTeacher({ tt, start, onBack, onDashboard }) {
  const [page, setPage] = useState(start)
  const [made, setMade] = useState(null) // the class that was just made
  // Fetched ahead, so the dashboard still opens when the laptop goes away in between.
  useEffect(() => { import('./Dashboard.jsx').catch(() => {}) }, [])

  async function enter(reply) {
    await classSync.startTeacher(reply)
    const { classes } = await classSync.askAsTeacher('class/list')
    if (classes.length) onDashboard()
    else setPage('teacher-class')
  }

  // A new account has no class yet, so nothing more is asked of the laptop. If that second
  // request failed, Try again would register the same email twice.
  async function enterNew(reply) {
    await classSync.startTeacher(reply)
    setPage('teacher-class')
  }

  switch (page) {
    case 'teacher-register':
      return <Register key={page} tt={tt} onBack={() => setPage('teacher-login')} onEnter={enterNew} />
    case 'teacher-class':
      return <NewClass key={page} tt={tt} onBack={() => onDashboard()} onLoggedOut={() => setPage('teacher-login')} onMade={(own) => { setMade(own); setPage('teacher-ready') }} />
    case 'teacher-ready':
      return <Ready key={page} tt={tt} made={made} onHome={() => onDashboard(made.id)} />
    default:
      return <Login key="teacher-login" tt={tt} onBack={onBack} onRegister={() => setPage('teacher-register')} onEnter={enter} />
  }
}

function Login({ tt, onBack, onRegister, onEnter }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const form = useSend({ tt, errors: { wrong_login: ['password', 'teacher.wrong'] }, other: 'password' })
  const submit = () => form.send(async () => onEnter(await askClassroom('teacher/login', { email, password })))

  if (form.lost) return <AcLost tt={tt} teacher sending={form.sending} onRetry={submit} onBack={form.leaveLost} />
  return (
    <AcPage tt={tt} tone="sky" title={tt('teacher.hello')} say={tt('teacher.helloSay')} pose="owl-read" onBack={onBack}>
      <form className="ac-form" noValidate onSubmit={(e) => { e.preventDefault(); submit() }}>
        <AcField tt={tt} icon="mail" label={tt('teacher.email')} placeholder={tt('teacher.emailExample')} inputMode="email" autoCapitalize="none" autoComplete="username" error={form.errorOf('email')} value={email} onValue={setEmail} />
        <AcField tt={tt} icon="lock" secret reveal label={tt('teacher.password')} help={tt('teacher.forgot')} autoCapitalize="none" autoComplete="current-password" error={form.errorOf('password')} value={password} onValue={setPassword} />
        <div className="ac-end">
          <AcSubmit tt={tt} sending={form.sending} disabled={!isEmail(email) || password.length < 8}>{tt('account.login')}</AcSubmit>
          <p className="ac-or">{tt('teacher.new')} <SbButton variant="link" onClick={onRegister}>{tt('teacher.create')}</SbButton></p>
        </div>
      </form>
    </AcPage>
  )
}

function Register({ tt, onBack, onEnter }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [key, setKey] = useState('')
  const form = useSend({ tt, errors: { wrong_key: ['key', 'teacher.wrongKey'], email_taken: ['email', 'teacher.emailTaken'] }, other: 'key' })
  const submit = () => form.send(async () => onEnter(await askClassroom('teacher/register', { name, email, password, key })))
  const ready = name.trim() && isEmail(email) && password.length >= 8 && key.length === 6

  if (form.lost) return <AcLost tt={tt} teacher sending={form.sending} onRetry={submit} onBack={form.leaveLost} />
  return (
    <AcPage tt={tt} tone="sky" title={tt('teacher.registerTitle')} say={tt('teacher.registerSay')} pose="owl-teach" onBack={onBack}>
      <form className="ac-form" noValidate onSubmit={(e) => { e.preventDefault(); submit() }}>
        <AcField tt={tt} icon="person" label={tt('account.name')} placeholder={tt('teacher.nameHint')} maxLength={40} autoComplete="name" autoCapitalize="words" error={form.errorOf('name')} value={name} onValue={setName} />
        <AcField tt={tt} icon="mail" label={tt('teacher.email')} placeholder={tt('teacher.emailExample')} inputMode="email" autoCapitalize="none" autoComplete="username" error={form.errorOf('email')} value={email} onValue={setEmail} />
        <AcField tt={tt} icon="lock" secret reveal label={tt('teacher.password')} help={tt('teacher.passwordHint')} autoCapitalize="none" autoComplete="new-password" error={form.errorOf('password')} value={password} onValue={setPassword} />
        <AcField tt={tt} kind="code" icon="key" label={tt('teacher.key')} help={tt('teacher.keyHint')} error={form.errorOf('key')} value={key} onValue={setKey} />
        <div className="ac-end">
          <AcSubmit tt={tt} sending={form.sending} disabled={!ready}>{tt('teacher.registerSubmit')}</AcSubmit>
        </div>
      </form>
    </AcPage>
  )
}

function NewClass({ tt, onBack, onLoggedOut, onMade }) {
  const [grade, setGrade] = useState(GRADES[0])
  const [section, setSection] = useState('')
  const form = useSend({ tt, other: 'section' })
  const submit = () => form.send(async () => {
    try {
      onMade((await classSync.askAsTeacher('class/create', { grade, section })).class)
    } catch (error) {
      if (error.code !== 'signed_out') throw error
      onLoggedOut()
    }
  })

  if (form.lost) return <AcLost tt={tt} teacher sending={form.sending} onRetry={submit} onBack={form.leaveLost} />
  return (
    <AcPage tt={tt} tone="mint" title={tt('teacher.classTitle')} say={tt('teacher.classSay')} pose="owl-board" onBack={onBack}>
      <form className="ac-form" noValidate onSubmit={(e) => { e.preventDefault(); submit() }}>
        <div className="ac-field">
          <p className="ac-label" id="class-grade">{tt('teacher.grade')}</p>
          <div className="sb-grades" role="radiogroup" aria-labelledby="class-grade">
            {GRADES.map((value, i) => (
              <label key={value} className={`sb-grade is-${GRADE_TONE[i]}`}>
                <input type="radio" name="grade" checked={grade === value} onChange={() => setGrade(value)} />
                <span>{tt('teacher.grade')}</span>
                <b>{value}</b>
              </label>
            ))}
          </div>
        </div>
        <AcField tt={tt} icon="house" label={tt('teacher.section')} placeholder={tt('teacher.sectionExample')} maxLength={24} autoComplete="off" autoCapitalize="words" error={form.errorOf('section')} value={section} onValue={setSection} />
        <div className="ac-end">
          <AcSubmit tt={tt} sending={form.sending} disabled={!section.trim()}>{tt('teacher.classSubmit')}</AcSubmit>
        </div>
      </form>
    </AcPage>
  )
}

function Ticket({ tt, own }) {
  return (
    <div className="ac-ticket">
      <div>{tt('class.gradeSection', own)}</div>
      <strong>{own.code}</strong>
      <p>{tt('account.code')}</p>
    </div>
  )
}

function Ready({ tt, made, onHome }) {
  const steps = [1, 2, 3]
  return (
    <AcPage tt={tt} tone="mint" title={tt('teacher.readyTitle')} say={tt('teacher.readySay')} pose="owl-star" onBack={onHome}>
      <div className="ac-form">
        <Ticket tt={tt} own={made} />
        <ol className="ac-steps">
          {steps.map((n) => (
            <li key={n}>
              <i aria-hidden="true">{n}</i>
              <div><b>{tt(`teacher.step${n}`)}</b><span className="ac-muted">{tt(`teacher.step${n}Note`, { choice: tt('role.student') })}</span></div>
            </li>
          ))}
        </ol>
        <div className="ac-end"><SbButton full onClick={onHome}>{tt('teacher.dashboard')}</SbButton></div>
      </div>
    </AcPage>
  )
}
