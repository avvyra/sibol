// Sound on/off button of the top bar. Toggles the master mute (music + SFX).
import { useEffect, useState } from 'react'
import { isMuted, loadSoundPrefs, toggleMute, sfx } from '../lib/sound.js'
import { makeT } from '../lib/i18n.js'
import { DEFAULT_LANG } from '../lib/lang.js'
import { SbIconButton } from './sb/index.js'

export default function SoundToggle({ lang = DEFAULT_LANG }) {
  const tt = makeT(lang)
  const [muted, setMuted] = useState(isMuted())

  useEffect(() => {
    let alive = true
    loadSoundPrefs().then((prefs) => {
      if (alive) setMuted(prefs.muted)
    })
    return () => {
      alive = false
    }
  }, [])

  function onClick() {
    const next = toggleMute()
    setMuted(next)
    if (!next) sfx('click') // little confirmation when turning sound back on
  }

  // The label already says what a press will do, so there is no aria-pressed:
  // together they would read as "Turn sound on, pressed".
  return (
    <SbIconButton
      icon={muted ? 'soundOff' : 'soundOn'}
      label={tt(muted ? 'sound.unmute' : 'sound.mute')}
      onClick={onClick}
    />
  )
}
