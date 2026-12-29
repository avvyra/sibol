import { useEffect, useMemo, useState } from 'react'
import { Mascot } from '../ui/Mascot.jsx'
import { SbAccordion, SbButton, SbChip, SbEmpty, SbLessonRow, SbMasteryMeter, SbMessage, SbPlant, SbSearchField, SbTag, SbTopBar, masteryStage } from '../ui/sb/index.js'
import { hasAnswered } from '../lib/mastery.js'
import { topicTitle, topicTitleLocalized } from '../lib/topics.js'
import { makeT } from '../lib/i18n.js'
import { difficultyFor } from '../lib/difficulty.js'
import { isLessonStarted, summarizeLessons } from '../lib/progress.js'
import './TopicPicker.css'

const ALL = '__all__'
const DIFFICULTIES = [ALL, 'madali', 'katamtaman', 'mahirap']
const DIFFICULTY_TONE = { madali: 'mint', katamtaman: 'sun', mahirap: 'cheek' }

// Practice (a main tab: topics due for review) and Browse (every topic, opened
// from Lessons). Design: design-reference/screens/Practice.png and Browse.png
export default function TopicPicker({
  competencies,
  mastery,
  due = {},
  grade = 6,
  mode = 'browse',
  online = true,
  lang = 'taglish',
  onPick,
  onBack,
  onBrowse,
  soundButton,
}) {
  const tt = makeT(lang)
  const [difficulty, setDifficulty] = useState(ALL)
  const [search, setSearch] = useState('')
  const [answered, setAnswered] = useState(null) // null until read from this device
  const [openDomains, setOpenDomains] = useState({}) // only the groups the learner opened or closed
  const practice = mode === 'practice'

  useEffect(() => {
    let live = true
    Promise.all(competencies.map(async (c) => [c.ref, await hasAnswered(c.ref, grade)])).then((pairs) => {
      if (live) setAnswered(new Set(pairs.filter(([, value]) => value).map(([ref]) => ref)))
    })
    return () => { live = false }
  }, [competencies, grade, mastery])

  const shown = useMemo(() => {
    const query = search.trim().toLowerCase()
    const list = competencies.filter((c) => {
      const title = `${topicTitle(c.ref, c.competency)} ${topicTitleLocalized(c.ref, c.competency, lang)}`.toLowerCase()
      const practiceMatch = !practice || (answered?.has(c.ref) && (mastery[c.ref] ?? 0) < 0.8)
      return practiceMatch &&
        (difficulty === ALL || difficultyFor(c.competency) === difficulty) &&
        (!query || title.includes(query) || c.competency.toLowerCase().includes(query))
    })
    if (practice) list.sort((a, b) => (due[a.ref] ?? Infinity) - (due[b.ref] ?? Infinity))
    return list
  }, [answered, competencies, difficulty, due, lang, mastery, practice, search])

  const groups = useMemo(() => {
    const byDomain = new Map()
    for (const competency of shown) {
      if (!byDomain.has(competency.domain)) byDomain.set(competency.domain, [])
      byDomain.get(competency.domain).push(competency)
    }
    return [...byDomain.entries()].map(([name, lessons]) => ({ name, lessons }))
  }, [shown])

  const searching = Boolean(search.trim())

  // With a search or difficulty chosen, topics may be due but hidden: that is "no results".
  const noPracticeDue = practice && !searching && difficulty === ALL && shown.length === 0
  const loading = practice && !answered

  return (
    <main className="sb-page has-nav">
      <div className={`sb-hero sb-topics-hero ${practice ? 'is-sky' : ''}`}>
        <SbTopBar tt={tt} online={online} onBack={practice ? undefined : onBack}>{soundButton}</SbTopBar>
        <div className="sb-topics-title">
          <div>
            <h1>{tt(practice ? 'topics.practiceHeading' : 'topics.heading')}</h1>
            <p>{tt(practice ? 'topics.practiceSub' : 'topics.sub')}</p>
          </div>
          <Mascot size={144} alt="" scene={practice ? 'study' : undefined} pose={practice ? undefined : 'kalma'} />
        </div>
      </div>

      <div className="sb-topics-main">
        <SbSearchField label={tt('topics.search')} inputMode="search" value={search} onChange={(e) => setSearch(e.target.value)} />
        <div className="sb-topics-filters" role="group" aria-label={tt('difficulty.label')}>
          {DIFFICULTIES.map((value) => (
            <SbChip key={value} active={difficulty === value} onClick={() => setDifficulty(value)}>
              {value === ALL ? tt('topics.all') : tt(`difficulty.${value}`)}
            </SbChip>
          ))}
        </div>
        {practice && <SbMessage tone="tip">{tt('topics.practiceTip')}</SbMessage>}

        {!loading && noPracticeDue && (
          <SbEmpty title={tt('topics.nothingDue')} action={<SbButton full iconEnd="arrowRight" onClick={onBrowse}>{tt('topics.browseNew')}</SbButton>} />
        )}
        {!loading && !noPracticeDue && shown.length === 0 && <SbEmpty icon="search" title={tt('topics.noResults')} />}

        {groups.map((group, groupIndex) => {
          // Practice is short, so it starts open; Browse opens its first group.
          const isOpen = searching || (openDomains[group.name] ?? (practice || groupIndex === 0))
          // "completed" means 100% mastery — answering once only makes a
          // lesson started. These used to be the same number here, which is
          // why Practice reported lessons Lessons still called Not started.
          const { completed, started, averageStartedMastery } = summarizeLessons(
            group.lessons.map((lesson) => ({
              answered: answered?.has(lesson.ref),
              score: mastery[lesson.ref] ?? 0,
            })),
          )
          return (
            <SbAccordion
              key={group.name}
              open={isOpen}
              locked={searching}
              onToggle={() => setOpenDomains((current) => ({ ...current, [group.name]: !isOpen }))}
              end={tt(isOpen ? 'topics.hideLessons' : 'topics.showLessons')}
              head={(
                <span className="sb-topics-group">
                  <strong>{tt(`domain.${group.name}`)}</strong>
                  <small>
                    <span>{tt(group.lessons.length === 1 ? 'topics.lessonCountOne' : 'topics.lessonCount', { count: group.lessons.length })} ·</span>{' '}
                    <span>{tt('topics.completedCount', { count: completed })}{started > completed && ' ·'}</span>{' '}
                    {started > completed && <span>{tt('topics.startedCount', { count: started - completed })}</span>}
                  </small>
                  {started > 0 && (
                    <SbMasteryMeter score={averageStartedMastery} showValue={false} label={`${tt('common.mastery')} ${Math.round(averageStartedMastery * 100)}%`} />
                  )}
                </span>
              )}
            >
              {group.lessons.map((c) => {
                const score = mastery[c.ref] ?? 0
                const { pct, stage } = masteryStage(score)
                const lessonDifficulty = difficultyFor(c.competency)
                return (
                  <SbLessonRow key={c.ref} lesson={c} title={topicTitleLocalized(c.ref, c.competency, lang)} onClick={() => onPick(c)}>
                    <span className="sb-topics-facts">
                      <SbTag tone={DIFFICULTY_TONE[lessonDifficulty]}>{tt(`difficulty.${lessonDifficulty}`)}</SbTag>
                      {isLessonStarted(answered?.has(c.ref), score) && <b><SbPlant stage={stage} />{pct}%</b>}
                    </span>
                  </SbLessonRow>
                )
              })}
            </SbAccordion>
          )
        })}
      </div>
    </main>
  )
}
