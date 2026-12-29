import { useEffect, useState } from 'react'
import { Mascot } from './Mascot.jsx'
import { MODE_TILE } from './sb/index.js'
import { MODES } from '../lib/tutor-modes.js'
import { MODE_TRANSITION, modeTransitionTimes } from '../lib/mode-ui.js'

// The same times the timers use, for the CSS (ui/sb/components.css).
const DURATIONS = {
  '--sb-cover-enter': `${MODE_TRANSITION.enterMs}ms`,
  '--sb-cover-fill': `${MODE_TRANSITION.enterMs + MODE_TRANSITION.holdMs}ms`,
  '--sb-cover-exit': `${MODE_TRANSITION.exitMs}ms`,
}

function prefersReducedMotion() {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

// Full-page cover shown while the app switches learning mode. onApply runs while
// the screen is covered, so the new look appears as the cover lifts.
export default function ModeTransition({ to, tt, lang, onApply, onDone }) {
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    const times = modeTransitionTimes(prefersReducedMotion())
    const timers = [
      window.setTimeout(onApply, times.apply),
      window.setTimeout(() => setLeaving(true), times.exit),
      window.setTimeout(onDone, times.done),
    ]
    return () => timers.forEach(window.clearTimeout)
    // Runs once per switch; the parent remounts this with a new key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const mode = MODES[to] ?? MODES.none
  const { tone } = MODE_TILE[to] ?? MODE_TILE.none
  return (
    // mode-transition is the hook that keeps lib/motion.js away from this cover.
    <div
      className={`sb-app sb-cover mode-transition is-${tone} ${leaving ? 'is-leaving' : ''} ${to === 'kalma' ? 'is-calm' : ''}`}
      style={DURATIONS}
      role="status"
      aria-live="polite"
    >
      <Mascot size={214} alt="" pose={mode.id} className="sb-cover-gabo" />
      <div className="sb-cover-text">
        <p>{tt('mode.switching')}</p>
        <h2>{mode.label[lang]}</h2>
        <p>{mode.gloss[lang]}</p>
      </div>
      <span className="sb-cover-bar" aria-hidden="true"><i /></span>
    </div>
  )
}
