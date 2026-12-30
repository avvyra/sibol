import { useEffect, useState } from 'react'
import gaboStudy from '../assets/gabo/gabo-study.webp'
import { SbButton, SbPlant } from '../ui/sb/index.js'
import { makeT } from '../lib/i18n.js'
import './Generating.css'

const SUB_KEYS = ['questions.generatingSub', 'questions.generatingSub2', 'questions.generatingSub3', 'questions.generatingSub4']
const SUB_STEP_MS = 3200

// `art` replaces the studying Gabo; the games show him playing. A slow question server
// can take over a minute, so onCancel lets the learner go back.
export default function Generating({ lang = 'taglish', art = <img src={gaboStudy} alt="" />, className = '', onCancel }) {
  const tt = makeT(lang)
  const [elapsedMs, setElapsedMs] = useState(0)

  useEffect(() => {
    const start = performance.now()
    const timer = setInterval(() => setElapsedMs(performance.now() - start), 200)
    return () => clearInterval(timer)
  }, [])

  const subKey = SUB_KEYS[Math.min(SUB_KEYS.length - 1, Math.floor(elapsedMs / SUB_STEP_MS))]
  // Decelerating curve so the bar keeps visibly inching forward on slow AI
  // responses instead of sitting frozen at a fixed width.
  const progress = 12 + 83 * (1 - Math.exp(-elapsedMs / 9000))

  return (
    <main className={`sb-page sb-generating ${className}`}>
      {art}
      <div role="status">
        <h1>{tt('questions.generating')}</h1>
        <p>{tt(subKey)}</p>
      </div>
      {/* An estimate, not a measurement, so it is hidden from screen readers. */}
      <div className="sb-mastery" aria-hidden="true">
        <span className="sb-vine"><i style={{ width: `${progress}%` }} /></span>
        <SbPlant stage={progress > 80 ? 2 : progress > 45 ? 1 : 0} size={48} />
      </div>
      {onCancel && <SbButton variant="ghost" onClick={onCancel}>{tt('common.cancel')}</SbButton>}
    </main>
  )
}
