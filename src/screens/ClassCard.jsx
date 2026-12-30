import { useState } from 'react'
import backpack from '../assets/art/icon-backpack.webp'
import owl from '../assets/art/owl-wave-still.webp'
import { SbButton, SbCard, SbIcon, SbSheet, SbTile } from '../ui/sb/index.js'
import { classSync } from '../lib/class-sync.js'
import './Account.css'

const DATE_LANG = { en: 'en-PH', fil: 'fil-PH', taglish: 'en-PH' }
const RESULT = { shared: 'classCard.shared', unreachable: 'classCard.lost', pending: 'classCard.pending', failed: 'error.failed' }

function sharedText(at, tt, lang) {
  if (!at) return tt('classCard.sharedNever')
  const day = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  const shared = new Date(at)
  const today = new Date()
  if (day(shared) >= day(today)) return tt('classCard.sharedToday')
  today.setDate(today.getDate() - 1)
  if (day(shared) === day(today)) return tt('classCard.sharedYesterday')
  return tt('classCard.sharedOn', { date: shared.toLocaleDateString(DATE_LANG[lang], { month: 'short', day: 'numeric' }) })
}

// Profile: the class of a student with an account, or the way to join one.
// onOpen(page) opens a page of Account.jsx; onLoggedOut runs when the progress is put away.
export default function ClassCard({ account, tt, lang, onOpen, onLoggedOut }) {
  const [busy, setBusy] = useState(null) // 'share' | 'logout'
  const [result, setResult] = useState(null)
  const [left, setLeft] = useState(0) // answers that are not shared, while it asks

  if (account?.role !== 'student') {
    return (
      <section className="ac-class is-join" aria-labelledby="class-title">
        <div className="ac-class-row">
          <SbTile art={backpack} />
          <div><h2 id="class-title">{tt('classCard.joinTitle')}</h2><span className="ac-muted">{tt('classCard.joinNote')}</span></div>
        </div>
        <SbButton full onClick={() => onOpen('join')}>{tt('login.join')}</SbButton>
      </section>
    )
  }

  const { grade, section, teacher, status, ended, sharedAt, waiting } = account
  const pending = status === 'pending'

  async function share() {
    setBusy('share')
    setResult(null)
    setResult(await classSync.share({ restore: true }))
    setBusy(null)
  }
  async function logOut(sure) {
    setBusy('logout')
    const unshared = await classSync.logOut({ sure })
    if (!unshared) return onLoggedOut()
    setLeft(unshared)
    setBusy(null)
  }

  const note = ended ? tt('classCard.ended')
    : result ? RESULT[result] && tt(RESULT[result])
      : waiting > 0 && !pending ? tt(waiting === 1 ? 'classCard.waitingOne' : 'classCard.waitingMany', { count: waiting }) : null

  return (
    <SbCard as="section" className="ac-class" aria-labelledby="class-title">
      <div className="ac-class-row">
        <SbTile art={owl} tone="mint" />
        <div>
          <h2 id="class-title">{tt('class.gradeSection', { grade, section })}</h2>
          <span className="ac-muted">{pending && !ended ? tt('classCard.pending') : `${teacher} · ${sharedText(sharedAt, tt, lang)}`}</span>
        </div>
      </div>
      <p className={note ? 'ac-class-note' : 'sr-only'} role="status">{note}</p>
      <div className="ac-pair">
        {ended ? (
          <SbButton onClick={() => onOpen('login')}>{tt('classCard.loginAgain')}</SbButton>
        ) : pending ? (
          <SbButton variant="ghost" onClick={() => onOpen('waiting')}>{tt('classCard.seePending')}</SbButton>
        ) : (
          <SbButton variant="ghost" disabled={Boolean(busy)} onClick={share}>{tt(busy === 'share' ? 'classCard.sharing' : 'classCard.share')}</SbButton>
        )}
        <SbButton variant="ghost" disabled={Boolean(busy)} onClick={() => logOut(false)}>{tt(busy === 'logout' ? 'account.working' : 'account.logout')}</SbButton>
      </div>

      {left > 0 && (
        <SbSheet
          variant="dialog"
          title={tt('logout.title')}
          icon={<span className="sb-sheet-icon is-warning"><SbIcon name="warning" size={34} /></span>}
          describedBy="logout-copy"
          onClose={() => busy !== 'logout' && setLeft(0)}
        >
          <p id="logout-copy" className="sb-profile-confirm">{tt(left === 1 ? 'logout.one' : 'logout.many', { count: left })}</p>
          <div className="sb-profile-confirm-actions">
            <SbButton full disabled={busy === 'logout'} onClick={() => setLeft(0)}>{tt('logout.stay')}</SbButton>
            <SbButton variant="ghost" full disabled={busy === 'logout'} onClick={() => logOut(true)}>{tt('account.logout')}</SbButton>
          </div>
        </SbSheet>
      )}
    </SbCard>
  )
}
