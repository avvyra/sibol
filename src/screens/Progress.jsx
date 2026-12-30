import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import {
  MODE_TILE, SbButton, SbCard, SbChoice, SbHeroTitle, SbIcon, SbLessonsState, SbMasteryMeter, SbMathFloat, SbSheet, SbTag, SbTile, SbTopBar,
} from '../ui/sb/index.js'
import { loadStreak } from '../lib/mastery.js'
import { loadHistory } from '../lib/history.js'
import { LANGS } from '../lib/lang.js'
import { MODES, MODE_IDS } from '../lib/tutor-modes.js'
import { makeT } from '../lib/i18n.js'
import ClassCard from './ClassCard.jsx'
import './Progress.css'
import { isLessonCompleted, isLessonInProgress } from '../lib/progress.js'
import { GRADES } from '../lib/grades.js'

const DOMAIN_ROWS = [
  { key: 'measurement', label: 'Measurement & Geometry', tone: 'blue', matches: /measurement|geometry/i },
  { key: 'number', label: 'Number & Algebra', tone: 'mint', matches: /number|algebra/i },
  { key: 'statistics', label: 'Statistics & Probability', tone: 'purple', matches: /statistics|probability|data/i },
]

const ACHIEVEMENT_DEFS = [
  // Names and requirements resolve through i18n at render time.
  { key: 'shape', icon: 'shape', tone: 'mint' },
  { key: 'number', icon: 'number', tone: 'sky' },
  { key: 'data', icon: 'data', tone: 'rose' },
  { key: 'streak', icon: 'flame', tone: 'yellow' },
  { key: 'quiz', icon: 'quiz', tone: 'lavender' },
  { key: 'master', icon: 'trophy', tone: 'gold' },
]

const AWARDS_PER_ROW = 3

// The streak and answers read last time. The tab opens with them, then reads them again,
// so the numbers never start from 0. `who` keeps one student's numbers from the next.
let lastRead = null
const NO_HISTORY = []

// The learner's profile: who, progress, achievements, settings.
// account: who is logged in (lib/class-sync.js), or null.
export default function Progress({ account = null, onAccount, onLoggedOut, competencies, mastery, studentName = '', grade = 6, online = true, lang = 'taglish', onChangeGrade, onLang, mode = 'none', onMode, lessonsState = 'ready', soundButton = null }) {
  const tt = makeT(lang)
  const [saved, setSaved] = useState(lastRead?.who === account?.id ? lastRead : null) // { who, streak, history } | null while it loads the first time
  const [failed, setFailed] = useState(false)
  const [showAllAchievements, setShowAllAchievements] = useState(false)
  const [revealedAchievement, setRevealedAchievement] = useState(null)
  const [expandedPreference, setExpandedPreference] = useState(null)
  const [pendingGrade, setPendingGrade] = useState(null)
  const [changingGrade, setChangingGrade] = useState(false)
  const gradeRowRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([loadStreak(), loadHistory()]).then(([streak, history]) => {
      lastRead = { who: account?.id, streak, history }
      if (!cancelled) setSaved(lastRead)
    }).catch(() => !cancelled && setFailed(true))
    return () => { cancelled = true }
  }, [grade, mastery, account?.id])

  const streak = saved?.streak ?? 0
  const history = saved?.history ?? NO_HISTORY
  const progressState = lessonsState === 'ready' && !saved ? (failed ? 'error' : 'loading') : lessonsState
  // A lesson is in `mastery` from its first answer on, also when that answer was wrong.
  const answered = useMemo(
    () => new Set(competencies.map(({ ref }) => ref).filter((ref) => Object.hasOwn(mastery, ref))),
    [competencies, mastery],
  )

  const answeredScores = competencies.filter((competency) => answered.has(competency.ref)).map((competency) => mastery[competency.ref] ?? 0)
  const average = answeredScores.length ? answeredScores.reduce((sum, value) => sum + value, 0) / answeredScores.length : 0
  const averagePct = Math.round(average * 100)
  const lessonsStarted = answered.size
  const lessonsInProgress = competencies.filter((competency) => isLessonInProgress(answered.has(competency.ref), mastery[competency.ref] ?? 0)).length
  const nameSize = studentName.length > 20 ? 'is-long' : studentName.length > 11 ? 'is-mid' : ''
  const languageLabel = LANGS.find((language) => language.key === lang)?.label ?? 'English'

  const domainProgress = useMemo(() => DOMAIN_ROWS.map((row) => {
    const lessons = competencies.filter((competency) => row.matches.test(competency.domain || ''))
    const score = lessons.length ? lessons.reduce((sum, competency) => sum + (mastery[competency.ref] ?? 0), 0) / lessons.length : 0
    return { ...row, score, pct: Math.round(score * 100) }
  }), [competencies, mastery])

  const achievements = useMemo(() => {
    // "Complete the first lesson in this domain" means ANY lesson in it, not
    // just the domain's first competency.
    const firstLessonComplete = (matches) =>
      competencies.some((competency) => matches.test(competency.domain || '') && isLessonCompleted(mastery[competency.ref] ?? 0))
    const currentRefs = new Set(competencies.map((competency) => competency.ref))
    const unlocked = {
      shape: firstLessonComplete(/measurement|geometry/i),
      number: firstLessonComplete(/number|algebra/i),
      data: firstLessonComplete(/statistics|probability|data/i),
      streak: streak >= 2,
      quiz: hasPerfectQuiz(history, currentRefs),
      master: domainProgress.some((domain) => domain.pct >= 100),
    }
    return ACHIEVEMENT_DEFS
      .map((achievement) => ({ ...achievement, unlocked: unlocked[achievement.key] }))
      .sort((a, b) => Number(b.unlocked) - Number(a.unlocked))
  }, [competencies, domainProgress, history, mastery, streak])
  const unlockedAchievementCount = achievements.filter((achievement) => achievement.unlocked).length
  const shownAchievements = achievements.slice(0, showAllAchievements ? undefined : AWARDS_PER_ROW)
  const achievementProgress = unlockedAchievementCount / ACHIEVEMENT_DEFS.length

  function togglePreference(section) {
    setPendingGrade(null)
    setExpandedPreference((current) => current === section ? null : section)
  }

  async function confirmGradeChange() {
    if (pendingGrade === null || pendingGrade === grade || changingGrade) return
    setChangingGrade(true)
    try {
      await onChangeGrade?.(pendingGrade)
      gradeRowRef.current?.focus() // the option that opened the dialog is about to go away
      setPendingGrade(null)
      setExpandedPreference(null)
    } finally {
      setChangingGrade(false)
    }
  }

  const preferences = [
    {
      key: 'grade', icon: 'cap', tone: 'sun', label: tt('profile.gradeLevel'), value: tt('onboarding.gradeLabel', { grade }), listLabel: tt('profile.chooseGrade'),
      options: GRADES.map((optionGrade) => (
        <SbChoice key={optionGrade} checked={optionGrade === grade} onClick={() => optionGrade !== grade && (account ? onChangeGrade?.(optionGrade) : setPendingGrade(optionGrade))}>
          <span>{tt('onboarding.gradeLabel', { grade: optionGrade })}</span>
        </SbChoice>
      )),
    },
    {
      key: 'language', icon: 'globe', tone: 'mint', label: tt('common.language'), value: languageLabel, listLabel: tt('profile.chooseLanguage'),
      options: LANGS.map((language) => (
        <SbChoice key={language.key} checked={lang === language.key} onClick={() => onLang?.(language.key)}>
          <span>{language.label}</span>
        </SbChoice>
      )),
    },
    {
      key: 'mode', icon: 'sparkle', tone: 'sky', label: tt('profile.mode'), value: MODES[mode]?.label[lang] ?? MODES.none.label[lang], listLabel: tt('profile.chooseMode'),
      options: MODE_IDS.map((id) => (
        <SbChoice key={id} checked={mode === id} onClick={() => onMode?.(id)}>
          <SbTile {...MODE_TILE[id]} />
          <span className="sb-profile-mode">
            <span><strong>{MODES[id].label[lang]}</strong> <span className="is-muted">{MODES[id].gloss[lang]}</span></span>
            <span>{MODES[id].description[lang]}</span>
          </span>
        </SbChoice>
      )),
    },
  ]

  return (
    <main className="sb-page has-nav">
      <SbMathFloat />
      <div className="sb-hero is-cheek is-profile">
        <SbTopBar tt={tt} online={online}>{soundButton}</SbTopBar>
        <SbHeroTitle title={studentName || tt('profile.learner')} size={nameSize} pose="wave">
          <SbTag>{tt('onboarding.gradeLabel', { grade })}</SbTag>
        </SbHeroTitle>
      </div>

      <div className="sb-profile">
        {progressState !== 'ready' && <SbLessonsState state={progressState} tt={tt} />}
        {progressState === 'ready' && (
          <>
            <SbCard as="section" tone="board" className="sb-profile-board" aria-labelledby="progress-title">
              <div className="sb-profile-overall">
                <div>
                  <h2 id="progress-title">{tt('profile.overall')}</h2>
                  {lessonsStarted > 0 && <p>{tt('profile.overallNote')}</p>}
                </div>
                <strong>{averagePct}%</strong>
              </div>
              <SbMasteryMeter score={average} label={tt('profile.overall')} showValue={false} />
              <ul className="sb-profile-stats" aria-label={tt('profile.learningSummary')}>
                <li>
                  <span>{tt('profile.currentStreak')}</span>
                  <strong><SbIcon name="flame" size={26} />{tt(streak === 1 ? 'profile.dayCount' : 'profile.dayCountPlural', { count: streak })}</strong>
                  {streak > 0 && <span>{tt('profile.keepGoing')}</span>}
                </li>
                <li>
                  <span>{tt('progress.lessonsHeading')}</span>
                  <strong><SbIcon name="book" size={26} />{tt(lessonsStarted === 1 ? 'profile.lessonCount' : 'profile.lessonCountPlural', { count: lessonsStarted })}</strong>
                  <span>{tt('profile.inProgress', { count: lessonsInProgress })}</span>
                </li>
              </ul>
            </SbCard>

            <SbCard as="section" className="sb-profile-awards" aria-labelledby="achievements-title">
              <div className="sb-profile-awards-head">
                <div>
                  <h2 id="achievements-title">{tt('profile.achievements')}</h2>
                  <p>{tt('profile.achievementsUnlocked', { count: unlockedAchievementCount, total: ACHIEVEMENT_DEFS.length })}</p>
                </div>
                <SbButton variant="link" sound={false} onClick={() => setShowAllAchievements((showing) => !showing)} aria-expanded={showAllAchievements}>
                  {tt(showAllAchievements ? 'profile.showLess' : 'profile.viewAll')}
                </SbButton>
              </div>
              <div className="sb-vine" role="progressbar" aria-label={tt('profile.achievementProgress')} aria-valuemin="0" aria-valuemax={ACHIEVEMENT_DEFS.length} aria-valuenow={unlockedAchievementCount}>
                <i style={{ width: `${achievementProgress * 100}%` }} />
              </div>
              <div className="sb-profile-award-grid">
                {shownAchievements.map((achievement, index) => {
                  const row = shownAchievements.slice(index + 1 - AWARDS_PER_ROW, index + 1)
                  const revealed = (index + 1) % AWARDS_PER_ROW === 0 && row.find(({ key }) => key === revealedAchievement)
                  return (
                    <Fragment key={achievement.key}>
                      <button
                        type="button"
                        className={`sb-profile-award is-${achievement.tone} ${achievement.unlocked ? '' : 'is-locked'}`}
                        onClick={() => setRevealedAchievement((current) => current === achievement.key ? null : achievement.key)}
                        title={tt(`achievement.${achievement.key}.req`)}
                        aria-expanded={revealedAchievement === achievement.key}
                        aria-label={`${tt(`achievement.${achievement.key}.name`)}, ${tt(achievement.unlocked ? 'profile.unlocked' : 'progress.locked')}. ${tt(`achievement.${achievement.key}.req`)}`}
                      >
                        <span className="sb-profile-badge">
                          <AchievementIcon kind={achievement.icon} />
                          <i><SbIcon name={achievement.unlocked ? 'check' : 'lock'} size={18} /></i>
                        </span>
                        <strong>{tt(`achievement.${achievement.key}.name`)}</strong>
                      </button>
                      {/* Under its own row, at full width, so it is easy to read. */}
                      {revealed && <p className="sb-profile-award-req">{tt(`achievement.${revealed.key}.req`)}</p>}
                    </Fragment>
                  )
                })}
              </div>
            </SbCard>
          </>
        )}

        <ClassCard account={account} tt={tt} lang={lang} onOpen={onAccount} onLoggedOut={onLoggedOut} />

        <SbCard as="section" className="sb-profile-prefs" aria-labelledby="preferences-title">
          <h2 id="preferences-title">{tt('profile.settings')}</h2>
          {preferences.map((preference) => {
            const open = expandedPreference === preference.key
            return (
              <div key={preference.key} className="sb-profile-pref">
                <button type="button" ref={preference.key === 'grade' ? gradeRowRef : undefined} onClick={() => togglePreference(preference.key)} aria-expanded={open}>
                  <SbTile icon={preference.icon} tone={preference.tone} />
                  <span className="sb-profile-pref-text"><strong>{preference.label}</strong><span>{preference.value}</span></span>
                  <SbIcon name="chevron" />
                </button>
                {open && <div className={`sb-profile-options is-${preference.key}`} role="radiogroup" aria-label={preference.listLabel}>{preference.options}</div>}
              </div>
            )
          })}
        </SbCard>
      </div>

      {pendingGrade !== null && (
        <SbSheet
          variant="dialog"
          title={tt('gradePicker.confirmTitle', { grade: pendingGrade })}
          icon={<span className="sb-sheet-icon is-warning"><SbIcon name="warning" size={34} /></span>}
          describedBy="profile-grade-confirm-copy"
          onClose={() => !changingGrade && setPendingGrade(null)}
        >
          <p id="profile-grade-confirm-copy" className="sb-profile-confirm">{tt('gradePicker.confirm')}</p>
          <div className="sb-profile-confirm-actions">
            <SbButton full onClick={() => setPendingGrade(null)} disabled={changingGrade}>{tt('gradePicker.noKeep', { grade })}</SbButton>
            <SbButton variant="ghost-danger" full onClick={confirmGradeChange} disabled={changingGrade}>{tt('gradePicker.yesChange')}</SbButton>
          </div>
        </SbSheet>
      )}
    </main>
  )
}

function hasPerfectQuiz(history, currentRefs) {
  let activeRef = null
  let correctRun = 0
  for (const attempt of history) {
    if (!currentRefs.has(attempt.ref)) continue
    if (!attempt.correct) {
      activeRef = null
      correctRun = 0
      continue
    }
    if (attempt.ref === activeRef) correctRun += 1
    else {
      activeRef = attempt.ref
      correctRun = 1
    }
    if (correctRun >= 5) return true
  }
  return false
}

// The achievement drawings of the first version, copied unchanged.
function AchievementIcon({ kind }) {
  if (kind === 'shape') {
    return <svg viewBox="0 0 64 64" aria-hidden="true"><path d="M10 52 29 15l19 37H10Z" fill="var(--gb-surface-strong)" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" /><path d="m18 46 11-21 11 21H18Z" fill="none" stroke="currentColor" strokeWidth="2.5" /><path d="M42 12h10v40H42Z" fill="var(--gb-primary)" stroke="currentColor" strokeWidth="2.5" transform="rotate(-12 47 32)" /><path d="M46 18h6m-6 7h4m-4 7h6m-6 7h4" stroke="currentColor" strokeWidth="1.6" /></svg>
  }
  if (kind === 'number') {
    return <svg viewBox="0 0 64 64" aria-hidden="true"><rect x="10" y="10" width="44" height="44" rx="8" fill="var(--gb-surface-strong)" stroke="currentColor" strokeWidth="3" /><rect x="17" y="17" width="30" height="12" rx="3" fill="var(--gb-sky)" stroke="currentColor" strokeWidth="2" /><path d="M19 38h26M26 32v20M38 32v20" stroke="currentColor" strokeWidth="2.5" /><circle cx="21" cy="43" r="2" fill="var(--gb-primary)" /><circle cx="33" cy="37" r="2" fill="var(--gb-secondary)" /><circle cx="43" cy="48" r="2" fill="var(--gb-rose)" /></svg>
  }
  if (kind === 'data') {
    return <svg viewBox="0 0 64 64" aria-hidden="true"><path d="M10 52h34M15 47V34h8v13m4 0V22h8v25m4 0V14h8v33" fill="var(--gb-primary)" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" /><circle cx="43" cy="39" r="11" fill="var(--gb-surface-strong)" stroke="currentColor" strokeWidth="3" /><path d="m51 47 8 8" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></svg>
  }
  if (kind === 'flame') return <FlameIcon />
  if (kind === 'quiz') {
    return <svg viewBox="0 0 64 64" aria-hidden="true"><path d="m32 7 7 15 17 2-12 12 3 17-15-8-15 8 3-17L8 24l17-2Z" fill="var(--gb-surface-strong)" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" /><path d="m23 33 6 6 13-14" fill="none" stroke="var(--gb-success)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></svg>
  }
  return <svg viewBox="0 0 64 64" aria-hidden="true"><path d="M18 11h28v13c0 11-6 19-14 19s-14-8-14-19V11Z" fill="var(--gb-primary)" stroke="currentColor" strokeWidth="3" /><path d="M18 16H9v7c0 7 5 11 12 11m25-18h9v7c0 7-5 11-12 11M32 43v8m-10 4h20" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /><path d="m32 17 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z" fill="var(--gb-surface-strong)" stroke="currentColor" strokeWidth="2" /></svg>
}

function FlameIcon() {
  return <svg viewBox="0 0 48 56" width="42" height="46" aria-hidden="true"><path d="M27 3c3 10-2 13 5 20 4-4 4-8 3-11 8 7 11 16 9 25-2 10-10 16-20 16S5 46 4 36C3 26 9 18 16 10c0 8 3 11 5 13 5-7 5-13 6-20Z" fill="var(--gb-peach-hover)" stroke="var(--gb-outline)" strokeWidth="2.5" strokeLinejoin="round" /><path d="M24 27c5 6 8 10 6 16-1 4-4 7-8 7-5 0-8-4-8-9 0-4 3-8 7-12 0 4 1 5 3 7 2-3 1-6 0-9Z" fill="var(--gb-primary-soft)" /></svg>
}
