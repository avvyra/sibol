import { thinkingClass } from '../../lib/thinking.js'
import { SbBuddy } from './Buddy.jsx'
import { SbButton } from './Buttons.jsx'
import SbIcon from './Icons.jsx'

const TONES = {
  tip: { icon: 'bulb' },
  info: { icon: 'info' },
  success: { icon: 'check', role: 'status' },
  error: { icon: 'warning', role: 'alert' },
}

// One-line or titled note. `icon` replaces the tone's own icon. Success and error are announced to screen readers.
export function SbMessage({ tone = 'info', icon, title, action, className = '', children }) {
  const { icon: toneIcon, role } = TONES[tone]
  return (
    <div className={`sb-message is-${tone} ${className}`} role={role}>
      <SbIcon name={icon ?? toneIcon} />
      <div className="sb-message-body">
        {title && <strong>{title}</strong>}
        {children && <span>{children}</span>}
        {action}
      </div>
    </div>
  )
}

// Fills the space where content will appear. The picture never carries meaning.
export function SbLoading({ title, className = '', children }) {
  return (
    <div className={`sb-loading ${className}`} role="status" aria-live="polite">
      <SbBuddy pose="read" size={210} />
      <p className="sb-state-title">{title}</p>
      {children && <p className="sb-state-text">{children}</p>}
    </div>
  )
}

// In place of a lesson list while the lessons open ('loading'), or when they could not
// ('error'). A failed lesson file stays failed until the page is loaded again
// (lib/content.js keeps it), so Try again reloads the app.
export function SbLessonsState({ state, tt }) {
  if (state !== 'error') return <SbLoading className="is-lessons" title={tt('lessons.loading')} />
  return (
    <SbEmpty
      icon="warning"
      title={tt('lessons.errorTitle')}
      action={<SbButton onClick={() => window.location.reload()}>{tt('classroom.retry')}</SbButton>}
    >
      {tt('lessons.errorBody')}
    </SbEmpty>
  )
}

// Shown only while a tutor request is pending. The 3D class keeps its own
// (ui/ThinkingIndicator.jsx); the dots and the timing are the same.
export function SbThinking({ text, mode }) {
  return (
    <div role="status" aria-live="polite" className={`${thinkingClass(mode)} flex items-center gap-3`}>
      <SbBuddy pose="idle" still size={36} className="gb-thinking-nova" />
      <span>{text}</span>
      <span className="gb-thinking-dots" aria-hidden="true"><i /><i /><i /></span>
    </div>
  )
}

// Nothing to show. With `icon` or `art` it is compact; otherwise a happy Gabo appears.
export function SbEmpty({ title, icon, art, action, className = '', children }) {
  return (
    <div className={`sb-empty ${icon || art ? 'is-compact' : ''} ${className}`} role="status">
      {art ?? (icon ? <span className="sb-empty-icon"><SbIcon name={icon} size={28} /></span> : <SbBuddy pose="celebrate" size={170} />)}
      <p className="sb-state-title">{title}</p>
      {children && <p className="sb-state-text">{children}</p>}
      {action}
    </div>
  )
}
