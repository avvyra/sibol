import { arrowTarget } from './answerState.js'
import { SbBuddy } from './Buddy.jsx'
import SbIcon from './Icons.jsx'

// The answers to pick from. One Tab stop: arrow keys move between them and select, as
// in any radio group. Selecting only calls onChoose. `children` draws one option;
// `isAnswer` marks the right one. Everything is locked once there is a result.
export function SbChoices({ options, value, result = null, isAnswer, onChoose, children, ...props }) {
  const locked = result !== null
  const picked = options.indexOf(value)

  function onKeyDown(event) {
    const radios = [...event.currentTarget.querySelectorAll('[role="radio"]')]
    const target = arrowTarget(event.key, radios.indexOf(event.target), radios.length)
    if (target === null || locked) return
    event.preventDefault()
    radios[target].focus()
    onChoose(options[target])
  }

  return (
    <div role="radiogroup" onKeyDown={onKeyDown} {...props}>
      {options.map((option, index) => (
        <SbChoice
          key={`${option}-${index}`}
          checked={index === picked}
          result={result}
          answer={Boolean(isAnswer?.(option))}
          disabled={locked}
          tabIndex={index === Math.max(0, picked) ? 0 : -1}
          onClick={() => onChoose(option)}
        >
          {children(option)}
        </SbChoice>
      ))}
    </div>
  )
}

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

// Class for the .sb-page of an answer screen: the whole screen turns green or red
// while the feedback shows. result: null when there is no feedback on screen.
export function resultTint(result) {
  return result === null ? 'sb-answering' : `sb-answering ${result ? 'is-right' : 'is-wrong'}`
}

// Check or X beside the feedback, so the color is never the only sign.
export function SbVerdict({ correct }) {
  return <span className={`sb-verdict ${correct ? 'is-good' : ''}`}><SbIcon name={correct ? 'check' : 'close'} size={22} /></span>
}

// Teacher Gabo's round help button. It is on the question screens, so he never moves.
export function SbGaboButton({ label, className = '', ...props }) {
  return (
    <button type="button" className={`sb-gabo-btn ${className}`} aria-label={label} title={label} {...props}>
      <SbBuddy pose="idle" still size={50} />
      <b aria-hidden="true">?</b>
    </button>
  )
}
