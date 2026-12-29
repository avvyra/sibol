import { useEffect, useMemo, useRef, useState } from 'react'
import { MODE_TILE, SbButton, SbCard, SbChoice, SbIcon, SbMasteryMeter, SbSheet, SbTag, SbTile, SbTopBar } from '../ui/sb/index.js'
import { Mascot } from '../ui/Mascot.jsx'
import { hasAnswered, loadStreak } from '../lib/mastery.js'
import { loadHistory } from '../lib/history.js'
import { LANGS } from '../lib/lang.js'
import { MODES, MODE_IDS } from '../lib/tutor-modes.js'
import { makeT } from '../lib/i18n.js'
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
  { key: 'shape', icon: 'angle', tone: 'sky' },
  { key: 'number', icon: 'hash', tone: 'mint' },
  { key: 'data', icon: 'chart', tone: 'cheek' },
  { key: 'streak', icon: 'flame', tone: 'sun' },
  { key: 'quiz', icon: 'check', tone: 'cheek' },
  { key: 'master', icon: 'trophy', tone: 'sun' },
]

// The learner's profile. Design: design-reference/screens/Profile*.png
export default function Progress({ competencies, mastery, studentName = '', grade = 6, online = true, lang = 'taglish', onChangeGrade, onLang, mode = 'none', onMode, soundButton = null }) {
  const tt = makeT(lang)
  const [answered, setAnswered] = useState(new Set())
  const [streak, setStreak] = useState(0)
  const [history, setHistory] = useState([])
  const [showAllAchievements, setShowAllAchievements] = useState(false)
  const [revealedAchievement, setRevealedAchievement] = useState(null)
  const [expandedPreference, setExpandedPreference] = useState(null)
  const [pendingGrade, setPendingGrade] = useState(null)
  const [changingGrade, setChangingGrade] = useState(false)
  const gradeRowRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      loadStreak(),
      loadHistory(),
      Promise.all(competencies.map(async (competency) => [competency.ref, await hasAnswered(competency.ref, grade)])),
    ]).then(([savedStreak, savedHistory, pairs]) => {
      if (cancelled) return
      setStreak(savedStreak)
      setHistory(savedHistory)
      setAnswered(new Set(pairs.filter(([, value]) => value).map(([ref]) => ref)))
    })
    return () => { cancelled = true }
  }, [competencies, grade, mastery])

  const answeredScores = competencies.filter((competency) => answered.has(competency.ref)).map((competency) => mastery[competency.ref] ?? 0)
  const average = answeredScores.length ? answeredScores.reduce((sum, value) => sum + value, 0) / answeredScores.length : 0
  const averagePct = Math.round(average * 100)
  const lessonsStarted = answered.size
  const lessonsInProgress = competencies.filter((competency) => isLessonInProgress(answered.has(competency.ref), mastery[competency.ref] ?? 0)).length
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
        <SbChoice key={optionGrade} checked={optionGrade === grade} onClick={() => optionGrade !== grade && setPendingGrade(optionGrade)}>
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
      <SbTopBar tt={tt} online={online}>{soundButton}</SbTopBar>
      <div className="sb-profile">
        <SbCard as="section" tone="board" className="sb-profile-board" aria-labelledby="profile-name">
          <div className="sb-profile-who">
            <Mascot size={98} alt="Gabo" scene="wink" />
            <div>
              <p>{tt('profile.myProfile')}</p>
              <h1 id="profile-name" className={studentName.length > 14 ? 'is-long' : ''}>{studentName || tt('profile.learner')}</h1>
              <SbTag tone="sun">{tt('onboarding.gradeLabel', { grade })}</SbTag>
            </div>
          </div>
          <div className="sb-profile-overall">
            <span>{tt('profile.overall')}</span>
            <strong>{averagePct}%</strong>
          </div>
          <SbMasteryMeter score={average} label={tt('profile.overall')} showValue={false} />
        </SbCard>

        <section className="sb-profile-stats" aria-label={tt('profile.learningSummary')}>
          <SbCard className="sb-profile-stat is-streak">
            <SbIcon name="flame" size={30} />
            <small>{tt('profile.currentStreak')}</small>
            <strong>{tt(streak === 1 ? 'profile.dayCount' : 'profile.dayCountPlural', { count: streak })}</strong>
            <span>{tt('profile.keepGoing')}</span>
          </SbCard>
          <SbCard className="sb-profile-stat">
            <SbIcon name="book" size={30} />
            <small>{tt('progress.lessonsHeading')}</small>
            <strong>{tt(lessonsStarted === 1 ? 'profile.lessonCount' : 'profile.lessonCountPlural', { count: lessonsStarted })}</strong>
            <span>{tt('profile.inProgress', { count: lessonsInProgress })}</span>
          </SbCard>
        </section>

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
            {achievements.slice(0, showAllAchievements ? undefined : 3).map((achievement) => (
              <button
                type="button"
                key={achievement.key}
                className={`sb-profile-award ${achievement.unlocked ? '' : 'is-locked'}`}
                onClick={() => setRevealedAchievement((current) => current === achievement.key ? null : achievement.key)}
                title={tt(`achievement.${achievement.key}.req`)}
                aria-label={`${tt(`achievement.${achievement.key}.name`)}, ${tt(achievement.unlocked ? 'profile.unlocked' : 'progress.locked')}. ${tt(`achievement.${achievement.key}.req`)}`}
              >
                <span className={`sb-tile is-${achievement.tone}`}>
                  <SbIcon name={achievement.icon} size={34} />
                  <i><SbIcon name={achievement.unlocked ? 'check' : 'lock'} size={16} /></i>
                </span>
                <strong>{tt(`achievement.${achievement.key}.name`)}</strong>
                {revealedAchievement === achievement.key && <small>{tt(`achievement.${achievement.key}.req`)}</small>}
              </button>
            ))}
          </div>
        </SbCard>

        <SbCard as="section" className="sb-profile-prefs" aria-labelledby="preferences-title">
          <h2 id="preferences-title">{tt('profile.preferences')}</h2>
          {preferences.map((preference) => {
            const open = expandedPreference === preference.key
            return (
              <div key={preference.key} className="sb-profile-pref">
                <button type="button" ref={preference.key === 'grade' ? gradeRowRef : undefined} onClick={() => togglePreference(preference.key)} aria-expanded={open}>
                  <SbTile icon={preference.icon} tone={preference.tone} />
                  <strong>{preference.label}</strong>
                  <span>{preference.value}</span>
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
