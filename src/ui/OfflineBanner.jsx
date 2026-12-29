import { useEffect, useRef, useState } from 'react'
import { SbIcon } from './sb/index.js'

const OFFLINE_MS = 5000
const BACK_ONLINE_MS = 2500

// App-wide connection panel. The per-screen badge is small, and a learner who
// loses signal mid-lesson should see at once that Gabo keeps teaching offline.
// It is a toast, not a fixture: it covers the top of the screen, so it leaves
// after OFFLINE_MS and the per-screen badge carries the offline state from there.
// `online` comes from App.jsx (OS events plus the /api/ping probe). `over3d` keeps
// the look the 3D class was made with (styles/modes.css).
export default function OfflineBanner({ online, over3d = false, tt }) {
  const [state, setState] = useState(online ? 'hidden' : 'offline')
  const wasOffline = useRef(!online)

  useEffect(() => {
    if (!online) {
      wasOffline.current = true
      setState('offline')
      const timer = setTimeout(() => setState('hidden'), OFFLINE_MS)
      return () => clearTimeout(timer)
    }
    if (!wasOffline.current) return undefined
    wasOffline.current = false
    setState('back')
    const timer = setTimeout(() => setState('hidden'), BACK_ONLINE_MS)
    return () => clearTimeout(timer)
  }, [online])

  if (state === 'hidden') return null
  const back = state === 'back'

  if (!over3d) {
    return (
      <div className={`sb-app sb-offline ${back ? 'is-back' : ''}`} role="status" aria-live="polite" data-no-motion>
        {back ? <SbIcon name="check" /> : <span className="sb-offline-dot" aria-hidden="true" />}
        <span className="sb-offline-text">
          <strong>{tt(back ? 'offline.backTitle' : 'offline.title')}</strong>
          {!back && <span>{tt('offline.body')}</span>}
        </span>
      </div>
    )
  }

  return (
    <div className={`offline-banner ${back ? 'is-back' : ''}`} role="status" aria-live="polite" data-no-motion>
      <span className="offline-banner-dot" aria-hidden="true" />
      <span className="offline-banner-text">
        <strong>{tt(back ? 'offline.backTitle' : 'offline.title')}</strong>
        {!back && <span>{tt('offline.body')}</span>}
      </span>
    </div>
  )
}
