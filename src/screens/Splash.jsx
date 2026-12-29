import { SbButton, SbMathFloat, SbScene } from '../ui/sb/index.js'
import { makeT } from '../lib/i18n.js'
import './Setup.css'

// Welcome. Design: design-reference/screens/Main.png
export default function Splash({ onStart, lang = 'taglish' }) {
  const tt = makeT(lang)

  return (
    <main className="sb-page sb-welcome">
      <SbMathFloat />
      <div className="sb-welcome-in">
        <div className="sb-welcome-name">
          <h1>SIBOL</h1>
          <p>{tt('splash.tagline')}</p>
        </div>
        <SbScene layout="start" />
        <SbButton variant="sun" full iconEnd="arrowRight" onClick={onStart}>{tt('splash.start')}</SbButton>
      </div>
    </main>
  )
}
