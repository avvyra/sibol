import { Mascot } from './Mascot.jsx'
import { SbCard, SbIcon } from './sb/index.js'
import { MODES, normalizeMode } from '../lib/tutor-modes.js'
import './ModePreview.css'

// A small practice board drawn in the chosen mode, for the setup picker.
// It is a picture of the board (role="img"), not a working control.
export default function ModePreview({ mode, tt, lang }) {
  const active = normalizeMode(mode)

  return (
    <SbCard
      tone="board"
      className="mode-preview"
      data-preview={active}
      role="img"
      aria-label={tt('modePreview.label', { mode: MODES[active].label[lang] })}
    >
      <div className="mode-preview-text" aria-hidden="true">
        {active === 'none' && <SbIcon name="sparkle" size={18} />}
        {active === 'kalma' && <b>{tt('class.questionCount', { n: 1, total: 5 })}</b>}
        {active === 'pakinig' && <b><SbIcon name="soundOn" size={18} />0.8×</b>}
        {active === 'hakbang' && <b><SbIcon name="steps" size={18} />1 / 3</b>}

        {active === 'hakbang' && <p>{tt('modePreview.step')}</p>}
        <p className="mode-preview-question">
          {active === 'hakbang' && '2 + 5 = ?'}
          {active === 'pakinig' && <SpokenQuestion text={tt('modePreview.words')} />}
          {(active === 'none' || active === 'kalma') && tt('modePreview.question')}
        </p>
      </div>
      <Mascot size={78} alt="" pose={active} />
    </SbCard>
  )
}

// Listen mode marks the word being read. Here it rests on the first number,
// which is the third word of the question in every language.
function SpokenQuestion({ text }) {
  const words = text.split(' ')
  return <>{words.slice(0, 2).join(' ')} <mark>{words[2]}</mark> {words.slice(3).join(' ')}</>
}
