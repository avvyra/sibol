import { useEffect, useId, useRef, useState } from 'react'
import { checkAnswer } from '../lib/check.js'
import { localize } from '../lib/i18n.js'
import { vibrateCorrect, vibrateWrong } from '../lib/feedback.js'
import { sfx } from '../lib/sound.js'
import { SbButton, SbCard, SbIcon, SbTag, answerKeyboard } from './sb/index.js'

// calm (Kalma): no sound effect or shake on a wrong step. size 'large' (Hakbang):
// the bigger step card. onWrong tells the screen if the last try was wrong. Styled in ui/sb/components.css; the games use it too.
export default function StepScaffold({ item, lang, tt, onComplete, onWrong, calm = false, size = 'normal' }) {
  const [step, setStep] = useState(0)
  const [input, setInput] = useState('')
  const [wrong, setWrong] = useState(false)
  const inputRef = useRef(null)
  const inputId = useId()
  const steps = item.steps ?? []

  useEffect(() => {
    setStep(0)
    setInput('')
    setWrong(false)
  }, [item])

  useEffect(() => {
    onWrong?.(wrong)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wrong])

  function submit() {
    if (!input.trim()) return
    const expected = item.step_answers?.[step]
    const ok = expected == null || checkAnswer({ answer: expected }, input)
    if (!calm) sfx(ok ? 'correct' : 'wrong')
    if (ok) vibrateCorrect()
    else vibrateWrong()
    if (!ok) {
      setWrong(true)
      setInput('')
      window.setTimeout(() => inputRef.current?.focus(), 0)
      return
    }
    const next = step + 1
    if (next >= steps.length) onComplete()
    else {
      setStep(next)
      setInput('')
      setWrong(false)
      window.setTimeout(() => inputRef.current?.focus(), 0)
    }
  }

  return (
    <SbCard as="section" className={`sb-step ${size === 'large' ? 'is-large' : ''} ${wrong && !calm ? 'answer-shake' : ''}`}>
      <div className="sb-step-head">
        <b>{tt('class.stepCounter', { step: step + 1, total: steps.length })}</b>
        <SbTag tone="cheek" icon="steps">{tt('class.steps')}</SbTag>
      </div>
      <p className="sb-step-prompt">{localize(steps[step], lang)}</p>
      <div className="sb-step-answer">
        <label htmlFor={inputId}>{tt('common.yourAnswer')}</label>
        <input
          ref={inputRef}
          id={inputId}
          autoFocus
          value={input}
          onChange={(event) => { setInput(event.target.value); setWrong(false) }}
          onKeyDown={(event) => event.key === 'Enter' && submit()}
          autoComplete="off"
          {...answerKeyboard(item.step_answers?.[step])}
          type="text"
          aria-invalid={wrong || undefined}
          aria-describedby={wrong ? `${inputId}-error` : undefined}
          className={`sb-input ${wrong ? 'is-bad' : ''}`}
        />
        <SbButton full onClick={submit} disabled={!input.trim()}>{tt('common.submitAnswer')}</SbButton>
      </div>
      {wrong && <p id={`${inputId}-error`} className="sb-field-error" role="alert"><SbIcon name="repeat" size={22} />{tt('classroom.tryAgain')}</p>}
    </SbCard>
  )
}
