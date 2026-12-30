import { useId } from 'react'
import SbIcon from './Icons.jsx'

// Text input with a visible label. `error` shows a message and marks the input
// invalid; `correct` and `wrong` color a checked answer.
export function SbTextField({ label, error, correct = false, wrong = false, className = '', id, ...props }) {
  const autoId = useId()
  const inputId = id ?? autoId
  const errorId = `${inputId}-error`
  return (
    <div className={`sb-field ${className}`}>
      <label className="sb-field-label" htmlFor={inputId}>{label}</label>
      <input
        type="text"
        id={inputId}
        className={`sb-input ${error || wrong ? 'is-bad' : ''} ${correct && !error ? 'is-good' : ''}`}
        aria-invalid={error || wrong ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        {...props}
      />
      {error && (
        <p id={errorId} className="sb-field-error" role="alert"><SbIcon name="info" size={22} />{error}</p>
      )}
    </div>
  )
}

export function SbSearchField({ label, className = '', ...props }) {
  return (
    <div className={`sb-search ${className}`}>
      <SbIcon name="search" />
      <input type="search" className="sb-input" aria-label={label} placeholder={label} {...props} />
    </div>
  )
}
