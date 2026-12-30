import { useMemo, useState } from 'react'
import { SbAccordion, SbButton, SbChip, SbEmpty, SbHeroTitle, SbLessonRow, SbLessonsState, SbMasteryMeter, SbMathFloat, SbPlant, SbSearchField, SbTag, SbTopBar, masteryStage } from '../ui/sb/index.js'
import { topicTitle, topicTitleLocalized } from '../lib/topics.js'
import { makeT } from '../lib/i18n.js'
import { difficultyFor } from '../lib/difficulty.js'
import { isLessonCompleted, isLessonStarted, summarizeLessons } from '../lib/progress.js'
import iconFind from '../assets/art/icon-find.webp'
import './TopicPicker.css'

const ALL = '__all__'
const DIFFICULTIES = [ALL, 'madali', 'katamtaman', 'mahirap']
const DIFFICULTY_TONE = { madali: 'mint', katamtaman: 'sun', mahirap: 'cheek' }

// Practice (a main tab: topics due for review) and Browse (every topic, opened
// from Practice when nothing is due). Design: design-current/screens/Practice.png and Browse.png
export default function TopicPicker({
  competencies,
  mastery,
  due = {},
  mode = 'browse',
  online = true,
  lang = 'taglish',
  lessonsState = 'ready',
  onPick,
  onBack,
  onBrowse,
  soundButton,
}) {
  const tt = makeT(lang)
  const [difficulty, setDifficulty] = useState(ALL)
  const [search, setSearch] = useState('')
  const [openDomains, setOpenDomains] = useState({}) // only the groups the learner opened or closed
  const practice = mode === 'practice'

  // A lesson is in `mastery` from its first answer on, also when that answer was wrong.
  const isAnswered = (ref) => Object.hasOwn(mastery, ref)

  const shown = useMemo(() => {
    const query = search.trim().toLowerCase()
    const list = competencies.filter((c) => {
      const title = `${topicTitle(c.ref, c.competency)} ${topicTitleLocalized(c.ref, c.competency, lang)}`.toLowerCase()
      const practiceMatch = !practice || (Object.hasOwn(mastery, c.ref) && (mastery[c.ref] ?? 0) < 0.8)
      return practiceMatch &&
        (difficulty === ALL || difficultyFor(c.competency) === difficulty) &&
        (!query || title.includes(query) || c.competency.toLowerCase().includes(query))
    })
    if (practice) list.sort((a, b) => (due[a.ref] ?? Infinity) - (due[b.ref] ?? Infinity))
    return list
  }, [competencies, difficulty, due, lang, mastery, practice, search])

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
  const ready = lessonsState === 'ready'
  const noResults = ready && !noPracticeDue && shown.length === 0

  return (
    <main className="sb-page has-nav">
      {practice && <SbMathFloat />}
      <div className={`sb-hero is-scene ${practice ? 'is-sky' : ''}`}>
        <SbTopBar tt={tt} online={online} onBack={practice ? undefined : onBack}>{soundButton}</SbTopBar>
        <SbHeroTitle
          title={tt(practice ? 'topics.practiceHeading' : 'topics.heading')}
          pose={noResults ? 'idea' : practice ? 'write' : 'read'}
        >
          <p>{tt(practice ? 'topics.practiceSub' : 'topics.sub')}</p>
        </SbHeroTitle>
      </div>

      <div className="sb-topics-main">
        {!ready && <SbLessonsState state={lessonsState} tt={tt} />}
        {/* Nothing is due: there is nothing to search either. */}
        {ready && !noPracticeDue && (
          <>
            <SbSearchField label={tt('topics.search')} inputMode="search" value={search} onChange={(e) => setSearch(e.target.value)} />
            <div className="sb-topics-filters" role="group" aria-label={tt('difficulty.label')}>
              {DIFFICULTIES.map((value) => (
                <SbChip key={value} active={difficulty === value} onClick={() => setDifficulty(value)}>
                  {value === ALL ? tt('topics.all') : tt(`difficulty.${value}`)}
                </SbChip>
              ))}
            </div>
          </>
        )}

        {ready && noPracticeDue && (
          <SbEmpty title={tt('topics.nothingDue')} action={<SbButton full iconEnd="arrowRight" onClick={onBrowse}>{tt('topics.browseNew')}</SbButton>} />
        )}
        {noResults && <SbEmpty art={<span className="sb-empty-icon"><img src={iconFind} alt="" className="sb-art-icon" /></span>} title={tt('topics.noResults')} />}

        {groups.map((group, groupIndex) => {
          // Practice is short, so it starts open; Browse opens its first group.
          const isOpen = searching || (openDomains[group.name] ?? (practice || groupIndex === 0))
          // "completed" means 100% mastery — answering once only makes a
          // lesson started. These used to be the same number here, which is
          // why Practice reported lessons Lessons still called Not started.
          const { completed, started, averageStartedMastery } = summarizeLessons(
            group.lessons.map((lesson) => ({
              answered: isAnswered(lesson.ref),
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
                    <span>{tt(group.lessons.length === 1 ? 'topics.lessonCountOne' : 'topics.lessonCount', { count: group.lessons.length })}</span>{' '}
                    <span>{tt('topics.completedCount', { count: completed })}</span>{' '}
                    {started > completed && <span>{tt('topics.startedCount', { count: started - completed })}</span>}
                  </small>
                  {started > 0 && (
                    <SbMasteryMeter score={averageStartedMastery} label={`${tt('common.mastery')} ${Math.round(averageStartedMastery * 100)}%`} />
                  )}
                </span>
              )}
            >
              {group.lessons.map((c) => {
                const score = mastery[c.ref] ?? 0
                const { pct, stage } = masteryStage(score)
                const lessonDifficulty = difficultyFor(c.competency)
                const started = isLessonStarted(isAnswered(c.ref), score)
                return (
                  <SbLessonRow
                    key={c.ref}
                    lesson={c}
                    title={topicTitleLocalized(c.ref, c.competency, lang)}
                    action={tt(isLessonCompleted(score) ? 'progress.reviewLesson' : started ? 'progress.continue' : 'progress.start')}
                    onClick={() => onPick(c)}
                  >
                    <span className="sb-topics-facts">
                      <SbTag tone={DIFFICULTY_TONE[lessonDifficulty]}>{tt(`difficulty.${lessonDifficulty}`)}</SbTag>
                      {started && <b><SbPlant stage={stage} />{pct}%</b>}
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
