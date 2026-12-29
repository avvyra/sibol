import { useEffect, useMemo, useState } from 'react'
import {
  domainTone, SbBubble, SbButton, SbCard, SbChip, SbEmpty, SbIcon, SbLessonRow, SbMasteryMeter, SbMathFloat, SbPlant, SbScene, SbTabs, SbTag, SbTopBar,
} from '../ui/sb/index.js'
import LessonIcon from '../ui/LessonIcon.jsx'
import { hasAnswered } from '../lib/mastery.js'
import { topicTitleLocalized } from '../lib/topics.js'
import { makeT } from '../lib/i18n.js'
import { isLessonCompleted, isLessonInProgress } from '../lib/progress.js'
import './Home.css'

const INITIAL_VISIBLE_LESSONS = 3
const DOMAIN_ART = {
  sky: '/ui-assets/measurement-geometry.png',
  cheek: '/ui-assets/statistics-probability.png',
  sun: '/ui-assets/number-algebra.png',
}
const CHEERS = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `home.cheer.${n}`)

// Design: design-reference/screens/Lessons.png, with a shorter top and the big topic
// cards from the first version.
export default function Lessons({ competencies, mastery, next, studentName = '', grade = 6, online = true, lang = 'taglish', onPick, onViewAll, soundButton }) {
  const tt = makeT(lang)
  const [filter, setFilter] = useState('all')
  const [sort, setSort] = useState('desc')
  const [answered, setAnswered] = useState(new Set())
  const [expandedDomains, setExpandedDomains] = useState(new Set())
  const [revealedDomains, setRevealedDomains] = useState(new Set())

  useEffect(() => {
    let cancelled = false
    Promise.all(competencies.map(async (competency) => [competency.ref, await hasAnswered(competency.ref, grade)]))
      .then((pairs) => {
        if (!cancelled) setAnswered(new Set(pairs.filter(([, value]) => value).map(([ref]) => ref)))
      })
    return () => {
      cancelled = true
    }
  }, [competencies, grade, mastery])

  useEffect(() => {
    const firstDomain = next?.domain || competencies[0]?.domain
    setExpandedDomains(firstDomain ? new Set([firstDomain]) : new Set())
  }, [competencies, grade, next?.domain])

  useEffect(() => {
    setRevealedDomains(new Set())
  }, [competencies, filter, grade])

  const lessonItems = useMemo(
    () => competencies.map((competency) => ({
      c: competency,
      s: mastery[competency.ref] ?? 0,
      answered: answered.has(competency.ref),
    })),
    [answered, competencies, mastery],
  )

  const ordered = useMemo(() => {
    const list = lessonItems.filter((lesson) => {
      if (filter === 'started') return isLessonInProgress(lesson.answered, lesson.s)
      if (filter === 'completed') return isLessonCompleted(lesson.s)
      return true
    })
    list.sort((a, b) => (sort === 'asc' ? a.s - b.s : b.s - a.s))
    return list
  }, [filter, lessonItems, sort])

  const groups = useMemo(() => {
    const byDomain = new Map()
    for (const item of lessonItems) {
      const domain = item.c.domain || 'Math Lessons'
      if (!byDomain.has(domain)) byDomain.set(domain, { allLessons: [], lessons: [] })
      byDomain.get(domain).allLessons.push(item)
    }
    for (const item of ordered) {
      const domain = item.c.domain || 'Math Lessons'
      byDomain.get(domain).lessons.push(item)
    }
    return Array.from(byDomain, ([domain, value]) => ({ domain, ...value }))
      .filter((group) => group.lessons.length)
  }, [lessonItems, ordered])

  useEffect(() => {
    const visibleDomains = new Set(groups.map((group) => group.domain))
    setExpandedDomains((current) => {
      if (Array.from(current).some((domain) => visibleDomains.has(domain))) return current
      return groups[0]?.domain ? new Set([groups[0].domain]) : new Set()
    })
  }, [groups])

  const nextTitle = next ? topicTitleLocalized(next.ref, next.competency, lang) : ''
  const nextScore = next ? mastery[next.ref] ?? 0 : 0
  const nextStarted = nextScore > 0
  const greeting = studentName ? tt('home.greetingName', { name: studentName }) : tt('home.greeting')
  // Smaller for a long name, so the header keeps its height.
  const greetingSize = greeting.length > 17 ? 'is-long' : greeting.length > 13 ? 'is-mid' : ''

  function toggleDomain(domain) {
    setExpandedDomains((current) => {
      const updated = new Set(current)
      if (updated.has(domain)) updated.delete(domain)
      else updated.add(domain)
      return updated
    })
  }

  function toggleDomainLessons(domain) {
    setRevealedDomains((current) => {
      const updated = new Set(current)
      if (updated.has(domain)) updated.delete(domain)
      else updated.add(domain)
      return updated
    })
  }

  return (
    <main className="sb-page has-nav">
      <SbMathFloat />
      <div className="sb-hero sb-home-hero">
        <SbTopBar tt={tt} online={online}>{soundButton}</SbTopBar>
        <div className="sb-home-greeting">
          <h1 className={greetingSize}>{greeting}</h1>
          <SbTag>{tt('home.grade', { grade })}</SbTag>
          <GaboSays tt={tt} />
        </div>

        {next && (
          <SbCard as="section" tone="board" className="sb-home-next" aria-label={tt('progress.nextUp')}>
            <span className="sb-home-next-art">
              <LessonIcon refId={next.ref} title={nextTitle} competency={next.competency} domain={next.domain} size={44} strokeWidth={2.6} />
            </span>
            <div className="sb-home-next-copy">
              <h2>{nextTitle}</h2>
              <Mastery score={nextScore} tt={tt} />
            </div>
            <SbButton variant="sun" small onClick={() => onPick(next)}>
              {tt(nextStarted ? 'progress.continue' : 'progress.start')}
            </SbButton>
          </SbCard>
        )}
      </div>

      <section className="sb-home-lessons" aria-labelledby="lessons-title">
        <div className="sb-home-lessons-head">
          <h2 id="lessons-title">{tt('progress.lessonsHeading')}</h2>
          <SbButton variant="link" onClick={onViewAll}>{tt('home.viewAllTopics')}</SbButton>
        </div>
        <SbTabs
          label={tt('progress.filterLabel')}
          options={['all', 'started', 'completed'].map((value) => ({ value, label: tt('progress.filter.' + value) }))}
          value={filter}
          onChange={setFilter}
        />
        {filter === 'started' && (
          <div className="sb-home-sort" role="group" aria-labelledby="sort-label">
            <span id="sort-label">{tt('progress.sortBy')}</span>
            <div>
              <SbChip active={sort === 'asc'} onClick={() => setSort('asc')}><SbIcon name="arrowUp" size={20} />{tt('progress.asc')}</SbChip>
              <SbChip active={sort === 'desc'} onClick={() => setSort('desc')}><SbIcon name="arrowDown" size={20} />{tt('progress.desc')}</SbChip>
            </div>
          </div>
        )}

        {!groups.length && (
          <SbEmpty art={<SbPlant size={64} />} title={tt('progress.filterEmptyTitle')}>{tt('progress.filterEmptyBody')}</SbEmpty>
        )}
        {groups.map(({ domain, lessons, allLessons }) => {
          const revealed = revealedDomains.has(domain)
          const localizedDomain = tt('domain.' + domain)
          const domainLabel = localizedDomain.startsWith('domain.') ? domain : localizedDomain
          const completed = allLessons.filter((lesson) => isLessonCompleted(lesson.s)).length
          const domainScore = allLessons.length
            ? allLessons.reduce((sum, lesson) => sum + lesson.s, 0) / allLessons.length
            : 0
          const tone = domainTone(domain)
          const expanded = expandedDomains.has(domain)
          const listId = `sb-lessons-${tone}`
          const visibleLessons = revealed ? lessons : lessons.slice(0, INITIAL_VISIBLE_LESSONS)
          const hiddenCount = Math.max(0, lessons.length - INITIAL_VISIBLE_LESSONS)

          return (
            <article key={domain} className={`sb-domain is-${tone}`}>
              <h3>
                <button type="button" aria-expanded={expanded} aria-controls={expanded ? listId : undefined} onClick={() => toggleDomain(domain)}>
                  <span className="sb-domain-art"><img src={DOMAIN_ART[tone]} alt="" /></span>
                  <strong>{domainLabel}</strong>
                  <span>{tt('progress.completedCount', { completed, total: allLessons.length })}</span>
                  <Mastery score={domainScore} tt={tt} />
                  <span className="sb-btn is-ghost is-full">
                    {tt(expanded ? 'home.lessons.close' : 'home.lessons.cta')}
                    <SbIcon name="chevron" />
                  </span>
                </button>
              </h3>
              {expanded && (
                <div id={listId} className="sb-domain-lessons">
                  {visibleLessons.map(({ c, s, answered: lessonAnswered }) => {
                    const recommended = next?.ref === c.ref
                    const completedLesson = isLessonCompleted(s)
                    // History-backed, so a wrong answer no longer flips a
                    // lesson back to "Not started".
                    const startedLesson = isLessonInProgress(lessonAnswered, s)
                    return (
                      <SbLessonRow
                        key={c.ref}
                        lesson={c}
                        title={topicTitleLocalized(c.ref, c.competency, lang)}
                        action={tt(completedLesson && !recommended ? 'progress.reviewLesson' : startedLesson ? 'progress.continue' : 'progress.start')}
                        meter={(startedLesson || s > 0) && <Mastery score={s} tt={tt} />}
                        onClick={() => onPick(c)}
                      >
                        {recommended && <SbTag tone="sun">{tt('progress.recommended')}</SbTag>}
                        {!recommended && completedLesson && <small>{tt('progress.completed')}</small>}
                        {!recommended && !completedLesson && !startedLesson && <small>{tt('progress.notStarted')}</small>}
                      </SbLessonRow>
                    )
                  })}
                  {lessons.length > INITIAL_VISIBLE_LESSONS && (
                    <button type="button" className="sb-home-more" aria-expanded={revealed} onClick={() => toggleDomainLessons(domain)}>
                      {revealed ? tt('progress.showLess') : tt('progress.showMore', { count: hiddenCount })}
                    </button>
                  )}
                </div>
              )}
            </article>
          )
        })}
      </section>
    </main>
  )
}

// Never the same line twice in a row, also when the tab is opened again.
let lastCheer = null
function pickCheer() {
  const others = CHEERS.filter((key) => key !== lastCheer)
  return others[Math.floor(Math.random() * others.length)]
}

// Teacher Gabo and one short line of encouragement; a tap shows another. It is only
// a message: it does not use the AI tutor.
function GaboSays({ tt }) {
  const [cheer, setCheer] = useState(pickCheer)
  const [tapped, setTapped] = useState(false)
  useEffect(() => { lastCheer = cheer }, [cheer])

  return (
    <>
      <button
        type="button"
        className="sb-say"
        onClick={() => {
          setCheer(pickCheer())
          setTapped(true)
        }}
      >
        <SbBubble as="span" className="has-tail">{tt(cheer)}</SbBubble>
        <SbScene layout="greet" />
        <span className="sr-only">{tt('home.cheer.more')}</span>
      </button>
      {/* Reads the new line after a tap, not when the page opens. */}
      <span className="sr-only" role="status">{tapped ? tt(cheer) : ''}</span>
    </>
  )
}

// The percent is part of the label because these sit inside buttons, where screen
// readers read only the label.
function Mastery({ score, tt }) {
  return <SbMasteryMeter score={score} label={`${tt('common.mastery')} ${Math.round(score * 100)}%`} />
}
