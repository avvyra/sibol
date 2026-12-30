import { useEffect, useRef, useState } from 'react'
import LessonIcon from '../ui/LessonIcon.jsx'
import {
  domainTone, masteryStage, SbBuddy, SbButton, SbCard, SbIcon, SbIconButton, SbMasteryMeter, SbMessage, SbPlant, SbTile, SbTopBar,
} from '../ui/sb/index.js'
import { masteryColor } from '../lib/mastery.js'
import { topicTitleLocalized, topicArea } from '../lib/topics.js'
import { makeT, localize } from '../lib/i18n.js'
import { lessonTeaching } from '../lib/lesson-teaching.js'
import { TeacherNote } from './TeacherCard.jsx'
import './LessonBrief.css'

const TABS = ['brief.lessonOverview', 'brief.lessonSteps']
const TASKS = [
  { icon: 'book', tone: 'mint', key: 'brief.task.understandShort' },
  { icon: 'pencil', tone: 'sun', key: 'brief.task.answerShort' },
  { icon: 'hand', tone: 'sky', key: 'brief.task.askShort' },
]

// fromTeacher: { teacher, one } when the teacher assigned this lesson.
export default function LessonBrief({ fromTeacher = null, competency: c, score = 0, answered = false, online = true, lang = 'taglish', read = false, startError = null, onEnter, onEnter3D, onBack, soundButton }) {
  const tt = makeT(lang), title = topicTitleLocalized(c.ref, c.competency, lang), teaching = lessonTeaching(c)
  // `furthest` is the last part opened; Done on the second part opens the classes.
  // `read`: back from the preparing screen, so both parts were read already.
  const [step, setStep] = useState(read ? 1 : 0), [furthest, setFurthest] = useState(read ? 1 : 0)
  const [unlocked, setUnlocked] = useState(read)
  const tabRefs = useRef([]), tabListRef = useRef(null), entryRef = useRef(null), enterRef = useRef(null)

  const openViewed = (target) => {
    if (target <= furthest) setStep(target)
  }
  const next = () => {
    setFurthest(1)
    if (step === 0) setStep(1)
    else setUnlocked(true)
  }

  // A new part starts at its top, even when Next was far down a small screen.
  useEffect(() => {
    if (furthest) tabListRef.current.scrollIntoView({ block: 'nearest' })
  }, [step, furthest])

  // Done disappears once pressed, so the keyboard moves on to the button it opened.
  useEffect(() => {
    if (!unlocked) return
    enterRef.current.focus({ preventScroll: true })
    entryRef.current.scrollIntoView({ block: 'nearest' })
  }, [unlocked])

  const onTabKey = (event) => {
    const target = { ArrowLeft: 0, Home: 0, ArrowRight: 1, End: 1 }[event.key]
    if (target === undefined) return
    event.preventDefault()
    if (target > furthest) return
    openViewed(target)
    tabRefs.current[target].focus()
  }

  // The big size in the design fits short titles; this keeps long ones whole.
  const longTitle = title.length > 18 || title.split(' ').some((word) => word.length > 10)

  return (
    <main className="sb-page has-nav sb-brief">
      <SbCard tone="board" className="sb-brief-board">
        <SbTopBar tt={tt} online={online} onBack={onBack}>{soundButton}</SbTopBar>
        <div className="sb-brief-title">
          <div>
            <h1 className={longTitle ? 'is-long' : ''}>{title}</h1>
            <p>{tt(`domain.${c.domain}`)}</p>
          </div>
          <LessonIcon refId={c.ref} title={title} competency={c.competency} domain={c.domain} size={longTitle ? 88 : 112} strokeWidth={1.9} />
          <SbBuddy pose="geometry" size={124} />
        </div>
        {answered && <SbMasteryMeter score={score} label={tt('common.mastery')} />}
      </SbCard>

      <div className="sb-brief-main">
        {fromTeacher && <TeacherNote tt={tt} lang={lang} {...fromTeacher} />}
        <SbCard as="section" className="sb-brief-lesson" aria-label={tt('brief.intro')}>
          <div className="sb-parts" role="tablist" ref={tabListRef} aria-label={tt('brief.intro')} onKeyDown={onTabKey}>
            {TABS.map((key, index) => (
              <button
                key={key}
                ref={(node) => { tabRefs.current[index] = node }}
                type="button"
                role="tab"
                id={`sb-brief-tab-${index}`}
                className={index < furthest || unlocked ? 'is-done' : ''}
                aria-selected={index === step}
                aria-controls={index === step ? 'sb-brief-panel' : undefined}
                tabIndex={index === step ? 0 : -1}
                disabled={index > furthest}
                onClick={() => openViewed(index)}
              >
                {tt(key)}
              </button>
            ))}
          </div>

          <div key={step} id="sb-brief-panel" className="sb-brief-panel" role="tabpanel" aria-labelledby={`sb-brief-tab-${step}`}>
            {step === 0 ? (
              <>
                <p className="sb-brief-explanation">{localize(teaching.explanation, lang)}</p>
                <SbMessage icon="check" title={tt(lang === 'en' ? 'brief.contentStandard' : 'brief.lessonGoal')}>
                  {lang === 'en' ? c.content_standard : localize(teaching.example.prompt, lang)}
                </SbMessage>
              </>
            ) : (
              <>
                <h2>{tt('brief.whatYouDo')}</h2>
                <ol>
                  {TASKS.map(({ icon, tone, key }) => <li key={key}><SbTile icon={icon} tone={tone} /><span>{tt(key)}</span></li>)}
                </ol>
                <SbMessage tone="tip" title={tt('brief.learningTip')}>{tt('brief.learningTipText')}</SbMessage>
              </>
            )}
          </div>

          {!unlocked && (
            <div className="sb-brief-turn">
              {step === 1 && <SbIconButton icon="back" label={tt('brief.previous')} onClick={() => setStep(0)} />}
              <SbButton onClick={next}>{tt(step === 1 ? 'common.done' : 'common.next')}</SbButton>
            </div>
          )}
        </SbCard>

        {/* modes.css hides .lesson-brief-3d in Calm. */}
        <div className="sb-brief-entry" ref={entryRef}>
          {startError && (
            <SbMessage tone="error" action={<SbButton small onClick={startError === '3d' ? onEnter3D : onEnter}>{tt('classroom.retry')}</SbButton>}>
              {tt('brief.startError')}
            </SbMessage>
          )}
          <section className="sb-brief-entry" aria-live="polite">
            <SbButton ref={enterRef} variant="sun" full className="sb-brief-enter" icon={unlocked ? undefined : 'lock'} iconEnd={unlocked ? 'arrowRight' : undefined} disabled={!unlocked} onClick={onEnter}>
              {tt('brief.enter2d')}
            </SbButton>
            <SbButton variant="ghost" full className="lesson-brief-3d" icon={unlocked ? undefined : 'lock'} disabled={!unlocked} onClick={onEnter3D}>
              {tt('brief.enter3d')}
            </SbButton>
            {!unlocked && <p><SbBuddy pose="point" size={68} />{tt('brief.readBoth')}</p>}
          </section>
        </div>

        <ProgressSummary c={c} score={score} answered={answered} tt={tt} />
      </div>
    </main>
  )
}

function ProgressSummary({ c, score, answered, tt }) {
  const { pct, stage } = masteryStage(score), area = topicArea(c.ref, c.domain)
  const facts = [
    { tone: 'mint', art: <SbPlant stage={stage} size={28} />, value: answered ? `${pct}%` : '\u2014', label: tt('common.mastery') },
    { tone: 'sun', art: <SbIcon name="pencil" />, value: c.items.length, label: tt('brief.questions') },
    { tone: domainTone(area), art: <LessonIcon domain={area} size={28} />, value: tt(`domain.${area}`), label: tt('brief.category') },
    { tone: 'cheek', art: <SbIcon name="chart" />, value: tt(`band.${masteryColor(score).band}`), label: tt('brief.level') },
  ]
  return (
    <SbCard as="section" className="sb-brief-progress" aria-labelledby="sb-brief-progress-title">
      <h2 id="sb-brief-progress-title">{tt('brief.yourProgress')}</h2>
      <ul>
        {facts.map(({ tone, art, value, label }) => (
          <li key={label}>
            <span className={`sb-tile is-${tone}`}>{art}</span>
            <strong>{value}</strong>
            <small>{label}</small>
          </li>
        ))}
      </ul>
    </SbCard>
  )
}
