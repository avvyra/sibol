import { Mascot } from '../Mascot.jsx'
import SbIcon from './Icons.jsx'

// One answer to pick, inside a role="radiogroup". result: null before checking,
// then true or false; only the picked answer shows it. `answer` marks the right one
// even when it was not picked.
export function SbChoice({ checked, result = null, answer = false, children, ...props }) {
  const state = answer ? 'is-good' : !checked ? '' : result === null ? 'is-on' : result ? 'is-good' : 'is-miss'
  return (
    <button type="button" role="radio" aria-checked={checked} className={`sb-choice ${state}`} {...props}>
      <i aria-hidden="true" />
      {children}
      {(state === 'is-good' || state === 'is-miss') && <SbIcon name={state === 'is-good' ? 'check' : 'close'} />}
    </button>
  )
}

// Teacher Gabo's head-and-shoulders button. His pose follows the learning mode.
export function SbGaboButton({ label, className = '', ...props }) {
  return (
    <button type="button" className={`sb-gabo-btn ${className}`} aria-label={label} title={label} {...props}>
      <Mascot size={50} alt="" />
      <b aria-hidden="true">?</b>
    </button>
  )
}
