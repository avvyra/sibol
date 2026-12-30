import { useEffect, useId, useRef, useState } from 'react'
import gaboHead from '../assets/gabo/gabo-head.webp'
import { SbBackButton, SbBuddy, SbButton, SbIcon, SbMessage, useKeyboardSpace } from '../ui/sb/index.js'
import './Account.css'

// Pieces of the login and register pages (Account.jsx, AccountTeacher.jsx).

// One page: a colored top with Gabo or the owl, and the content below it.
// ready: the pose of the page that may come next when the laptop is gone. Its picture is
// loaded now, because it cannot be fetched then.
export function AcPage({ tt, tone = 'sun', title, say, pose, onBack, sprout = false, ready, children }) {
  const pageRef = useRef(null)
  const titleRef = useRef(null)
  useKeyboardSpace(pageRef)
  // A new page starts at its title, for screen readers.
  useEffect(() => { titleRef.current.focus({ preventScroll: true }) }, [])

  return (
    <main ref={pageRef} className={`sb-page ac is-${tone}`}>
      <div className={`ac-sky ${sprout ? 'ac-welcome' : ''}`}>
        <header className="sb-top">
          <SbBackButton label={tt('common.back')} onClick={onBack} />
          <span className="sb-brand"><img src={gaboHead} alt="" />SIBOL</span>
        </header>
        <div className="ac-hello">
          <div>
            <h1 ref={titleRef} tabIndex={-1}>{title}</h1>
            <p className="ac-say">{say}</p>
          </div>
          <div className="ac-gabo">
            {sprout && <Sprout />}
            <SbBuddy pose={pose} size={sprout ? 146 : 140} />
          </div>
        </div>
      </div>
      {children}
      {ready && <span hidden><SbBuddy pose={ready} /></span>}
    </main>
  )
}

function Sprout() {
  return (
    <svg className="ac-sprout" viewBox="0 0 340 300" aria-hidden="true">
      <path d="M170 300C168 240 176 170 170 90" fill="none" stroke="#1f7a4d" strokeWidth="9" strokeLinecap="round" />
      <path d="M170 252C92 256 28 208 14 116 104 110 164 160 170 252Z" fill="#7fd69b" />
      <path d="M170 246C132 196 88 158 36 132" fill="none" stroke="#1f7a4d" strokeWidth="4" strokeLinecap="round" />
      <path d="M171 202C174 106 236 52 328 52 326 148 262 202 171 202Z" fill="#b4ecc0" />
      <path d="M176 196C212 146 254 106 304 76" fill="none" stroke="#1f7a4d" strokeWidth="4" strokeLinecap="round" />
      <path d="M170 96C140 76 138 38 168 12 196 40 198 76 170 96Z" fill="#ffcb3d" />
    </svg>
  )
}

export function AcError({ id, children }) {
  return <p id={id} className="ac-bad" role="alert"><SbIcon name="info" size={22} />{children}</p>
}

// A field with a visible label. kind: 'text' | 'code' | 'pin'. `error` takes the place of
// `help` and is read aloud. `secret` hides what is typed; `reveal` adds the Show button.
export function AcField({ tt, label, icon, kind = 'text', help, error, secret = false, reveal = false, bad = Boolean(error), value, onValue, ...input }) {
  const id = useId()
  const [shown, setShown] = useState(false)
  const note = `${id}-note`
  const clean = {
    text: (typed) => typed,
    code: (typed) => typed.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6),
    pin: (typed) => typed.replace(/\D/g, '').slice(0, 4),
  }[kind]
  return (
    <div className="ac-field">
      <label className="ac-label" htmlFor={id}>{label}</label>
      <div className={`ac-input is-${kind} ${bad ? 'is-bad' : ''}`}>
        <SbIcon name={icon} />
        <input
          id={id}
          type={secret && !shown ? 'password' : 'text'}
          value={value}
          onChange={(e) => onValue(clean(e.target.value))}
          aria-invalid={bad || undefined}
          aria-describedby={help || error ? note : undefined}
          spellCheck={false}
          {...(kind === 'code' ? { autoComplete: 'off', autoCapitalize: 'characters' } : {})}
          {...(kind === 'pin' ? { inputMode: 'numeric' } : {})}
          {...input}
        />
        {reveal && (
          <button type="button" className="ac-show" onClick={() => setShown(!shown)} aria-label={tt(shown ? 'account.hideLabel' : 'account.showLabel')}>
            {tt(shown ? 'account.hide' : 'account.show')}
          </button>
        )}
      </div>
      {error ? <AcError id={note}>{error}</AcError> : help && <p id={note} className="ac-help">{help}</p>}
    </div>
  )
}

// The message for an error of the laptop. `own` has the texts of one form.
function messageFor(error, tt, own) {
  if (own[error.code]) return tt(own[error.code])
  if (error.code === 'wait') return tt('error.wait', { minutes: Math.ceil((error.seconds ?? 300) / 60) })
  if (error.code === 'too_many_requests') return tt('error.busy')
  if (error.code === 'invalid') return tt('error.check')
  return tt('error.failed')
}

// Sends a form once, also when the button is tapped twice.
// errors: error code -> [field, text key]. Other errors go to the field `other`.
export function useSend({ tt, errors = {}, other }) {
  const [sending, setSending] = useState(false)
  const [lost, setLost] = useState(false)
  const [error, setError] = useState(null) // { code, field, text }
  const busy = useRef(false)

  async function send(work) {
    if (busy.current) return
    busy.current = true
    setSending(true)
    setError(null)
    try {
      await work()
      setLost(false)
    } catch (failure) {
      const isLost = failure?.code === 'unreachable'
      setLost(isLost)
      if (!isLost) {
        const texts = Object.fromEntries(Object.entries(errors).map(([code, [, key]]) => [code, key]))
        const field = errors[failure.code]?.[0] ?? (failure.code === 'invalid' && failure.field) ?? other
        setError({ code: failure.code, field: field || other, text: messageFor(failure, tt, texts) })
      }
    } finally {
      busy.current = false
      setSending(false)
    }
  }
  return {
    send, sending, lost, error,
    errorOf: (field) => (error?.field === field ? error.text : null),
    clearError: () => setError(null),
    leaveLost: () => setLost(false),
  }
}

export function AcSubmit({ tt, sending, disabled, children }) {
  return <SbButton type="submit" full disabled={disabled || sending}>{sending ? tt('account.working') : children}</SbButton>
}

// The laptop is off or too far away. Try again sends the same form again.
export function AcLost({ tt, teacher = false, sending, onRetry, onBack, onLearn }) {
  return (
    <AcPage tt={tt} tone="cheek" title={tt('lost.title')} say={tt(teacher ? 'lost.sayTeacher' : 'lost.say')} pose={teacher ? 'owl-read' : 'idea'} onBack={onBack}>
      <div className="ac-form">
        {/* Taken away while it tries, so a screen reader hears it again when it fails again. */}
        {!sending && (
          <SbMessage tone="error" icon="wifiOff" title={tt('lost.message')}>{tt(teacher ? 'lost.whyTeacher' : 'lost.why')}</SbMessage>
        )}
        <ol className="ac-steps">
          <li><i aria-hidden="true">1</i><b>{tt('lost.wifi')}</b></li>
          <li><i aria-hidden="true">2</i><b>{tt(teacher ? 'lost.check' : 'lost.ask')}</b></li>
        </ol>
        <div className="ac-end">
          <SbButton full disabled={sending} onClick={onRetry}>{tt(sending ? 'account.working' : 'lost.retry')}</SbButton>
          {onLearn && <SbButton variant="ghost" full onClick={onLearn}>{tt('role.noAccount')}</SbButton>}
        </div>
      </div>
    </AcPage>
  )
}
