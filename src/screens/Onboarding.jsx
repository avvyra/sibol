import { useEffect, useRef, useState } from 'react'
import { set } from 'idb-keyval'
import { MODE_TILE, SbBackButton, SbBubble, SbButton, SbCard, SbIcon, SbPlant, SbScene, SbTile, useKeyboardSpace } from '../ui/sb/index.js'
import ModePreview from '../ui/ModePreview.jsx'
import { makeT } from '../lib/i18n.js'
import { GRADES } from '../lib/grades.js'
import { MODES, MODE_IDS, DEFAULT_MODE } from '../lib/tutor-modes.js'
import { ONBOARDING_STEPS } from '../lib/onboarding-flow.js'
import './Setup.css'

const STEP_TONE = { 1: 'sky', 2: 'sun', 3: 'plain', 4: 'sun', 5: 'sky' }
const GRADE_TONE = ['sun', 'cheek', 'mint']
const MASTERY_STAGES = ['band.red', 'band.orange', 'band.green', 'progress.completed']

// First-run setup. Design: design-reference/screens/Onboarding*.png
// account: { name, grade } of a student who joined a class. The class already gave both,
// so only the learning mode is asked.
export default function Onboarding({ lang = 'taglish', account = null, onDone }) {
  const tt = makeT(lang)
  const [step, setStep] = useState(account ? 3 : 1)
  const [grade, setGrade] = useState(account?.grade ?? null)
  const [name, setName] = useState(account?.name ?? '')
  const [mode, setMode] = useState(DEFAULT_MODE)
  const screenRef = useRef(null)
  const titleRef = useRef(null)
  useKeyboardSpace(screenRef)

  // Each step replaces the last one, so start it at the top and move focus to its
  // title for screen readers. The name step focuses its input instead.
  useEffect(() => {
    screenRef.current.scrollTop = 0
    if (step !== 2) titleRef.current?.focus({ preventScroll: true })
  }, [step])

  async function chooseGrade(value) {
    setGrade(value)
    await set('gabay:selectedGrade', value)
  }

  async function finish() {
    const cleanName = name.trim()
    if (!cleanName) return
    await Promise.all([set('gabay:studentName', cleanName), set('gabay:selectedGrade', grade)])
    onDone?.({ name: cleanName, grade, mode })
  }

  const title = { ref: titleRef, id: 'setup-title', tabIndex: -1 }

  return (
    <main ref={screenRef} className={`sb-page sb-setup is-${STEP_TONE[step]}`}>
      <div className="sb-setup-in">
        {!account && <header className="sb-setup-top">
          {step > 1 ? <SbBackButton label={tt('common.back')} onClick={() => setStep(step - 1)} /> : <span />}
          <div
            className="sb-setup-bars"
            role="progressbar"
            aria-label={tt('onboarding.step', { step, total: ONBOARDING_STEPS })}
            aria-valuemin={1}
            aria-valuemax={ONBOARDING_STEPS}
            aria-valuenow={step}
          >
            {Array.from({ length: ONBOARDING_STEPS }, (_, i) => <i key={i} className={i < step ? 'is-done' : ''} />)}
          </div>
          <b aria-hidden="true">{step} / {ONBOARDING_STEPS}</b>
        </header>}

        {step === 1 && (
          <div key="grade" className="sb-setup-body">
            <section className="sb-setup-stage">
              <SbBubble className="sb-setup-say"><h1 {...title}>{tt('onboarding.grade')}</h1></SbBubble>
              <SbScene layout="study" pose={grade ? 'celebrate' : 'point'} />
            </section>
            <div className="sb-setup-foot">
              <div className="sb-grades" role="radiogroup" aria-labelledby="setup-title">
                {GRADES.map((value, i) => (
                  <label key={value} className={`sb-grade is-${GRADE_TONE[i]}`}>
                    <input type="radio" name="grade" checked={grade === value} onChange={() => chooseGrade(value)} />
                    <span>{tt('onboarding.gradeLabel', { grade: '' }).trim()}</span>
                    <b>{value}</b>
                  </label>
                ))}
              </div>
              <SbButton full iconEnd="arrowRight" disabled={!grade} onClick={() => setStep(2)}>{tt('common.next')}</SbButton>
            </div>
          </div>
        )}

        {step === 2 && (
          <div key="name" className="sb-setup-body is-name">
            <section className="sb-setup-stage">
              <SbBubble className="sb-setup-say"><h1><label htmlFor="setup-name">{tt('onboarding.name')}</label></h1></SbBubble>
              <SbScene layout="listen" pose="listen" />
            </section>
            <div className="sb-setup-foot">
              <div className="sb-name-card">
                <div className="sb-name-strip"><b>SIBOL</b><span>{tt('onboarding.gradeLabel', { grade })}</span></div>
                <input
                  id="setup-name"
                  type="text"
                  className={name.length > 14 ? 'is-long' : ''}
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && name.trim() && setStep(3)}
                  placeholder={tt('onboarding.namePlaceholder')}
                  maxLength={40}
                  autoComplete="given-name"
                  autoCapitalize="words"
                  spellCheck={false}
                  enterKeyHint="next"
                />
              </div>
              <p className="sb-setup-note"><SbIcon name="lock" size={20} />{tt('onboarding.privacy')}</p>
              <SbButton full iconEnd="arrowRight" disabled={!name.trim()} onClick={() => setStep(3)}>{tt('common.next')}</SbButton>
            </div>
          </div>
        )}

        {step === 3 && (
          <div key="mode" className="sb-setup-body is-mode">
            <div className="sb-setup-intro">
              <h1 {...title}>{tt('onboarding.modeTitle')}</h1>
              <p>{tt('onboarding.modeHint')}</p>
            </div>
            <ModePreview mode={mode} tt={tt} lang={lang} />
            <div className="sb-modes" role="radiogroup" aria-labelledby="setup-title">
              {MODE_IDS.map((id) => (
                <label key={id} className="sb-mode">
                  <input type="radio" name="mode" checked={mode === id} onChange={() => setMode(id)} />
                  <SbTile {...MODE_TILE[id]} />
                  <span className="sb-mode-text">
                    <span><strong>{MODES[id].label[lang]}</strong> <span className="is-muted">{MODES[id].gloss[lang]}</span></span>
                    <span>{MODES[id].description[lang]}</span>
                    {mode === id && <span className="sb-mode-more is-muted">{MODES[id].useCase[lang]}</span>}
                  </span>
                </label>
              ))}
            </div>
            <SbButton full iconEnd="arrowRight" onClick={() => (account ? finish() : setStep(4))}>{tt('common.next')}</SbButton>
          </div>
        )}

        {step === 4 && (
          <div key="hello" className="sb-setup-body">
            <section className="sb-setup-stage">
              <SbBubble className="sb-setup-say is-long"><h1 {...title}>{tt('onboarding.greeting', { name: name.trim() })}</h1></SbBubble>
              <SbScene layout="hello" />
            </section>
            <div className="sb-setup-foot">
              <SbButton full iconEnd="arrowRight" onClick={() => setStep(5)}>{tt('common.next')}</SbButton>
            </div>
          </div>
        )}

        {step === 5 && (
          <div key="mastery" className="sb-setup-body">
            <section className="sb-setup-stage is-mastery">
              <div className="sb-setup-intro">
                <h1 {...title}>{tt('onboarding.masteryTitle')}</h1>
                <p>{tt('onboarding.mastery')}</p>
              </div>
              <SbScene layout="calm" pose="celebrate" />
              <SbCard as="ol" className="sb-stages" aria-label={tt('common.mastery')}>
                {MASTERY_STAGES.map((key, stage) => (
                  <li key={key}><SbPlant stage={stage} size={38 + stage * 6} />{tt(key)}</li>
                ))}
              </SbCard>
            </section>
            <div className="sb-setup-foot">
              <SbButton variant="sun" full iconEnd="arrowRight" onClick={finish}>{tt('onboarding.start')}</SbButton>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
