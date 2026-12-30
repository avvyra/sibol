// Bottom navigation: Lessons, Practice, Games, Profile. Always inside .sb-app.

import { makeT } from '../lib/i18n.js'
import { playSong } from '../lib/sound.js'
import { SbIcon } from './sb/index.js'

const ITEMS = [
  { key: 'lessons', tkey: 'nav.lessons', icon: 'book' },
  { key: 'practice', tkey: 'nav.practice', icon: 'pencil' },
  { key: 'games', tkey: 'nav.games', icon: 'game' },
  { key: 'profile', tkey: 'nav.profile', icon: 'person' },
]

export default function BottomNav({ active, onNav, lang = 'taglish' }) {
  const tt = makeT(lang)
  return (
    <nav className="sb-nav" aria-label={tt('nav.main')}>
      {ITEMS.map(({ key, tkey, icon }) => (
        <button
          key={key}
          type="button"
          className="sb-nav-item"
          aria-current={active === key ? 'page' : undefined}
          onClick={() => {
            playSong()
            onNav(key)
          }}
        >
          <span className="sb-nav-icon"><SbIcon name={icon} /></span>
          {tt(tkey)}
        </button>
      ))}
    </nav>
  )
}

// Old outline style: Games.jsx still shows it until its own redesign phase.
export function GameIcon() {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
      <rect x="3" y="8" width="18" height="10" rx="5" fill="none" stroke="var(--gb-outline)" strokeWidth="2.2" />
      <path d="M7 11 v4 M5 13 h4" stroke="var(--gb-outline)" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="16" cy="12.5" r="1.2" fill="var(--gb-outline)" />
      <circle cx="18.5" cy="14.5" r="1.2" fill="var(--gb-outline)" />
    </svg>
  )
}
