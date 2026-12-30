import { useSyncExternalStore } from 'react'
import calmStill from '../../assets/art/gabo-calm-still.webp'
import celebrate from '../../assets/art/gabo-celebrate.webp'
import celebrateStill from '../../assets/art/gabo-celebrate-still.webp'
import geometry from '../../assets/art/gabo-geometry.webp'
import geometryStill from '../../assets/art/gabo-geometry-still.webp'
import idea from '../../assets/art/gabo-idea.webp'
import ideaStill from '../../assets/art/gabo-idea-still.webp'
import idle from '../../assets/art/gabo-idle.webp'
import idleStill from '../../assets/art/gabo-idle-still.webp'
import listen from '../../assets/art/gabo-listen.webp'
import listenStill from '../../assets/art/gabo-listen-still.webp'
import point from '../../assets/art/gabo-point.webp'
import pointStill from '../../assets/art/gabo-point-still.webp'
import read from '../../assets/art/gabo-read.webp'
import readStill from '../../assets/art/gabo-read-still.webp'
import steps from '../../assets/art/gabo-steps.webp'
import stepsStill from '../../assets/art/gabo-steps-still.webp'
import wave from '../../assets/art/gabo-wave.webp'
import waveStill from '../../assets/art/gabo-wave-still.webp'
import write from '../../assets/art/gabo-write.webp'
import writeStill from '../../assets/art/gabo-write-still.webp'
import owlBoard from '../../assets/art/owl-board.webp'
import owlBoardStill from '../../assets/art/owl-board-still.webp'
import owlRead from '../../assets/art/owl-read.webp'
import owlReadStill from '../../assets/art/owl-read-still.webp'
import owlStar from '../../assets/art/owl-star.webp'
import owlStarStill from '../../assets/art/owl-star-still.webp'
import owlTeach from '../../assets/art/owl-teach.webp'
import owlTeachStill from '../../assets/art/owl-teach-still.webp'
import owlThink from '../../assets/art/owl-think.webp'
import owlThinkStill from '../../assets/art/owl-think-still.webp'
import owlWave from '../../assets/art/owl-wave.webp'
import owlWaveStill from '../../assets/art/owl-wave-still.webp'
import play from '../../assets/gabo/gabo-play.webp'
import { buddyArt } from './buddyArt.js'

// Only the pictures a screen uses are listed, so the build leaves the others out.
const ART = {
  'calm-still': calmStill,
  celebrate,
  'celebrate-still': celebrateStill,
  geometry,
  'geometry-still': geometryStill,
  idea,
  'idea-still': ideaStill,
  idle,
  'idle-still': idleStill,
  listen,
  'listen-still': listenStill,
  'owl-board': owlBoard,
  'owl-board-still': owlBoardStill,
  'owl-read': owlRead,
  'owl-read-still': owlReadStill,
  'owl-star': owlStar,
  'owl-star-still': owlStarStill,
  'owl-teach': owlTeach,
  'owl-teach-still': owlTeachStill,
  'owl-think': owlThink,
  'owl-think-still': owlThinkStill,
  'owl-wave': owlWave,
  'owl-wave-still': owlWaveStill,
  play,
  point,
  'point-still': pointStill,
  read,
  'read-still': readStill,
  steps,
  'steps-still': stepsStill,
  wave,
  'wave-still': waveStill,
  write,
  'write-still': writeStill,
}

// App.jsx mirrors the mode onto <html data-mode>, the same source Mascot.jsx reads.
function subscribeMode(onChange) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mode'] })
  return () => observer.disconnect()
}
const currentMode = () => document.documentElement.dataset.mode || 'none'

const lessMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)')
function subscribeMotion(onChange) {
  const query = lessMotion()
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}
const prefersLessMotion = () => lessMotion().matches

// Teacher Gabo in the redesign, and the owl on teacher screens. `pose` is the file name
// without "gabo-", or "owl-..."; `still` stops
// the movement on question screens; `mode` replaces the page's own learning mode, for
// the previews. The picture is decoration, so it has no text of its own.
export function SbBuddy({ pose = 'wave', size = 128, still = false, mode, className = '' }) {
  const pageMode = useSyncExternalStore(subscribeMode, currentMode)
  const reducedMotion = useSyncExternalStore(subscribeMotion, prefersLessMotion)
  const art = buddyArt(pose, { mode: mode ?? pageMode, still, reducedMotion })
  return (
    <img
      src={ART[art]}
      alt=""
      width={size}
      height={size}
      data-art={art}
      className={`sb-buddy ${className}`}
      style={{ width: size, height: size }}
    />
  )
}
