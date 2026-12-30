import gaboStar from '../../assets/gabo/gabo-star-pose.webp'
import gaboStudy from '../../assets/gabo/gabo-study.webp'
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
      <img src={gaboStudy} alt="" />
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

// Nothing to show. With `icon` or `art` it is compact; otherwise Gabo appears.
export function SbEmpty({ title, icon, art, action, className = '', children }) {
  return (
    <div className={`sb-empty ${icon || art ? 'is-compact' : ''} ${className}`} role="status">
      {art ?? (icon ? <span className="sb-empty-icon"><SbIcon name={icon} size={28} /></span> : <img src={gaboStar} alt="" />)}
      <p className="sb-state-title">{title}</p>
      {children && <p className="sb-state-text">{children}</p>}
      {action}
    </div>
  )
}
