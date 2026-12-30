import { useEffect, useRef, useState } from 'react'
import { get, set } from 'idb-keyval'
import { RichText } from '../ui/Primitives.jsx'
import { Mascot } from '../ui/Mascot.jsx'
import {
  domainTone, resultTint, SbBackButton, SbButton, SbChip, SbChoices, SbHeroTitle, SbIcon, SbLessonsState, SbMasteryMeter,
  SbMathFloat, SbMessage, SbMissedReview, SbNetStatus, SbSheet, SbTag, SbTextField, SbTopBar, SbVerdict, answerKeyboard, useAnswer,
} from '../ui/sb/index.js'
import { checkAnswer, choiceOptions } from '../lib/check.js'
import { feedbackFor, vibrateCorrect, vibrateWrong } from '../lib/feedback.js'
import { recordAttempt } from '../lib/history.js'
import { makeT, localize, localizeChoice } from '../lib/i18n.js'
import { sfx, playButtonSfx } from '../lib/sound.js'
import StepScaffold from '../ui/StepScaffold.jsx'
import { ChoiceVisual, QuestionVisual } from '../ui/LearningVisual.jsx'
import { topicTitleLocalized } from '../lib/topics.js'
import { modeUi } from '../lib/mode-ui.js'
import { revealSoon } from '../lib/scroll.js'
import Generating from './Generating.jsx'
import { startQuestionSession } from './question-prep.js'
import QuestionText from './QuestionText.jsx'
import './Games.css'

const COUNT_OPTIONS = [5, 10, 15, 20]

// Colors are in Games.css (is-<key>). `trim` is the edge along the top of the question
// card: one shape, repeated every 50 units.
const GAMES = [
  {
    key: 'store',
    image: '/game-store.png',
    badgeKeys: ['number', 'percent', 'ratio'],
    gameTag: 'store',
    trim: { path: 'M0 0h50v18a25 14 0 0 1-50 0z', colors: ['#f6917b', '#fffaf0'] },
  },
  {
    key: 'garden',
    image: '/game-garden.png',
    badgeKeys: ['geometry', 'area', 'perimeter'],
    gameTag: 'garden',
    trim: { path: 'M25 0c18 4 20 20 0 32c-20-12-18-28 0-32z', colors: ['#6fb99c', '#a5d8c2'] },
  },
  {
    key: 'house',
    image: '/game-house.png',
    badgeKeys: ['geometry', 'angles', 'volume'],
    gameTag: 'house',
    trim: { path: 'M0 0h50v12l-25 18-25-18z', colors: ['#46659c', '#8fabd6'] },
  },
  {
    key: 'fiesta',
    image: '/game-fiesta.png',
    badgeKeys: ['data', 'stats', 'probability'],
    gameTag: 'fiesta',
    trim: { path: 'M7 3h36l-18 29z', colors: ['#f6917b', '#46659c', '#ffcb3d'], line: true },
  },
]

export default function Games({ online = true, grade = 6, competencies = [], lessonsState = 'ready', mastery = {}, lang = 'taglish', mode = 'none', onAnswered = async () => {}, leaveRef, soundButton }) {
  const tt = makeT(lang)
  const ui = modeUi(mode)
  const [gameKey, setGameKey] = useState(null)
  const [started, setStarted] = useState(false)
  const [count, setCount] = useState(10)
  const [questions, setQuestions] = useState([])
  const [idx, setIdx] = useState(0)
  const { input, result, ...answer } = useAnswer() // result: null | true | false
  const [fb, setFb] = useState(null)
  const [coins, setCoins] = useState(0)
  const [streak, setStreak] = useState(0)
  const [answered, setAnswered] = useState(0)
  const [log, setLog] = useState([])
  const [feedbackReady, setFeedbackReady] = useState(false)
  const [attemptRecorded, setAttemptRecorded] = useState(false)
  const [stepsDone, setStepsDone] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [startError, setStartError] = useState(false)
  const [questionSource, setQuestionSource] = useState('bundled')
  const completionSaved = useRef(false)
  const inputRef = useRef(null)
  const choicesRef = useRef(null)
  const preparingRef = useRef(null)
  const [leave, setLeave] = useState(null) // where to go once the learner agrees to leave the game
  const questionRef = useRef(null)
  const actionRef = useRef(null)

  const game = GAMES.find((g) => g.key === gameKey) ?? null
  const round = questions[idx]
  const roundOptions = choiceOptions(round)
  const done = started && questions.length > 0 && idx >= questions.length
  const score = round?.ref ? mastery[round.ref] ?? 0 : 0

  // While a game is in progress, the bottom navigation asks here before it leaves.
  const inProgress = started && !done
  useEffect(() => {
    if (!leaveRef || !inProgress) return undefined
    leaveRef.current = (go) => setLeave(() => go)
    return () => { leaveRef.current = null }
  }, [inProgress, leaveRef])

  // Another tab was opened while the questions were being prepared.
  useEffect(() => () => preparingRef.current?.cancel(), [])

  // Victory jingle when a game finishes (summary appears).
  useEffect(() => {
    if (!done || completionSaved.current) return
    completionSaved.current = true
    if (ui.sfx) sfx('finish')
    ;(async () => set('gabay:gamesPlayed', ((await get('gabay:gamesPlayed')) ?? 0) + 1))()
  }, [done])

  // The answer button is below the choices, so on a small phone the question card can
  // be out of view. Bring it back for each new question and for its feedback.
  useEffect(() => {
    if (started && !done) revealSoon(questionRef, 'nearest')
  }, [started, done, idx, result])

  // The pressed button is replaced while the explanation is read, which drops the
  // keyboard focus. Give it to the next button.
  useEffect(() => {
    if (feedbackReady && document.activeElement === document.body) actionRef.current?.focus({ preventScroll: true })
  }, [feedbackReady])

  async function startGame() {
    if (!game || preparingRef.current) return
    setStartError(false)
    setGenerating(true)
    const preparing = startQuestionSession({
      grade,
      mode: 'game',
      scope: { key: `game:${game.key}`, game: game.gameTag },
      count,
      language: lang,
      mastery,
      connectivity: online,
      competencies,
    })
    preparingRef.current = preparing
    try {
      const session = await preparing.ready
      if (!session) return // cancelled
      const nextQuestions = session.questions
      setQuestions(nextQuestions)
      setQuestionSource(session.source)
      setStarted(true)
      setIdx(0)
      answer.clear()
      setFb(null)
      setCoins(0)
      setStreak(0)
      setAnswered(0)
      setLog([])
      setFeedbackReady(false)
      setAttemptRecorded(false)
      setStepsDone(!(nextQuestions[0]?.steps?.length > 0))
      completionSaved.current = false
    } catch {
      setStartError(true)
    } finally {
      if (preparingRef.current === preparing) {
        preparingRef.current = null
        setGenerating(false)
      }
    }
  }

  function cancelStart() {
    preparingRef.current?.cancel()
    preparingRef.current = null
    setGenerating(false)
  }

  function backToPicker() {
    setStartError(false)
    setGameKey(null)
    setStarted(false)
  }

  async function submit() {
    const ok = answer.submit((value) => checkAnswer(round, value))
    if (ok === null) return // nothing to check, or a double tap: count once
    const locRound = { ...round, q: localize(round.q, lang), solution: localize(round.solution, lang) }
    const f = feedbackFor(locRound, ok, lang, idx)
    setFb(f)
    if (ui.sfx) sfx(ok ? 'correct' : 'wrong')
    if (ok) vibrateCorrect()
    else vibrateWrong()
    if (ok && ui.sfx) sfx('coin')
    setCoins((n) => n + (ok ? 1 : 0))
    setStreak((n) => (ok ? n + 1 : 0))
    setFeedbackReady(false)
    window.setTimeout(() => setFeedbackReady(true), 2000)
    if (!attemptRecorded) {
      setAttemptRecorded(true)
      setAnswered((n) => n + 1)
      setLog((l) => [...l, { q: locRound.q, your: input.trim(), answer: round.answer, correct: ok, solution: locRound.solution }])
      recordAttempt({ ref: round.ref, q: locRound.q, your: input.trim(), answer: round.answer, correct: ok, feedback: ok ? f.headline : f.body, source: round.source ?? questionSource })
      await onAnswered(round.ref, ok)
    }
  }

  function nextRound() {
    setIdx((i) => {
      const next = i + 1
      setStepsDone(!(questions[next]?.steps?.length > 0))
      return next
    })
    answer.clear()
    setFb(null)
    setFeedbackReady(false)
    setAttemptRecorded(false)
  }

  function tryAgain() {
    answer.clear()
    setFb(null)
    setFeedbackReady(false)
    window.setTimeout(() => {
      if (inputRef.current) inputRef.current.focus()
      else choicesRef.current?.querySelector('[role="radio"]')?.focus({ preventScroll: true })
    }, 0)
  }

  function openPicker() {
    playButtonSfx()
    backToPicker()
  }

  // Each view has its own key, so it opens at the top of the page.
  // ---- Game picker ----
  if (!game) {
    return (
      <main key="picker" className="sb-page has-nav">
        <SbMathFloat />
        <div className="sb-hero is-scene is-mint">
          <SbTopBar tt={tt} online={online}>{soundButton}</SbTopBar>
          <SbHeroTitle title={tt('games.pick')} scene="play"><p>{tt('games.pickSub')}</p></SbHeroTitle>
        </div>
        <div className="sb-game-main sb-game-picker">
          {lessonsState !== 'ready' && <SbLessonsState state={lessonsState} tt={tt} />}
          {lessonsState === 'ready' && GAMES.map((g) => (
            <button
              key={g.key}
              type="button"
              onClick={() => {
                playButtonSfx()
                setGameKey(g.key)
              }}
              className={`sb-game-pick is-${g.key}`}
            >
              <img src={g.image} alt="" width="96" height="96" />
              <span className="sb-game-pick-text"><strong>{tt(`games.${g.key}.name`)}</strong><span>{tt(`games.${g.key}.tagline`)}</span></span>
              <GameTags game={g} tt={tt} />
            </button>
          ))}
        </div>
      </main>
    )
  }

  if (generating) return <Generating key="preparing" lang={lang} className="has-nav" art={<Mascot size={236} scene="play" alt="" />} onCancel={cancelStart} />

  // ---- Start screen ----
  if (!started) {
    return (
      <main key="setup" className="sb-page has-nav">
        <GameTop title={tt('games.title')} backLabel={tt('games.chooseAnother')} onBack={openPicker} online={online} tt={tt}>{soundButton}</GameTop>
        <div className="sb-game-main">
          <section className={`sb-game-hero is-${game.key}`}>
            <GameTrim trim={game.trim} />
            <img src={game.image} alt="" width="168" height="168" />
            <div>
              <h1>{tt(`games.${game.key}.name`)}</h1>
              <p>{tt(`games.${game.key}.tagline`)}</p>
            </div>
            <GameTags game={game} tt={tt} />
          </section>

          {/* number of questions (5–20) */}
          <section className="sb-game-challenge" aria-labelledby="game-challenge-title">
            <h2 id="game-challenge-title">{tt('games.challenge')}</h2>
            <p>{tt('games.howMany')}</p>
            <div role="group" aria-label={tt('games.howMany')}>
              {COUNT_OPTIONS.map((n) => (
                <SbChip
                  key={n}
                  active={count === n}
                  onClick={() => {
                    playButtonSfx()
                    setCount(n)
                  }}
                >
                  {n}
                </SbChip>
              ))}
            </div>
            <p>{tt('games.minMax')}</p>
          </section>

          {startError && (
            <SbMessage tone="error" action={<SbButton small onClick={startGame}>{tt('classroom.retry')}</SbButton>}>
              {tt('games.startError')}
            </SbMessage>
          )}
          <SbButton variant="sun" full iconEnd="arrowRight" className="sb-game-start" onClick={startGame}>
            {tt(`games.${game.key}.start`)}
          </SbButton>
        </div>
      </main>
    )
  }

  // ---- Summary ----
  if (done) {
    const correct = log.filter((l) => l.correct).length
    const wrong = log
      .map((entry, index) => ({ ...entry, sessionQuestion: questions[index] }))
      .filter((entry) => !entry.correct)
    const accuracy = log.length ? Math.round((correct / log.length) * 100) : 0
    const summaryKey = accuracy === 100 ? 'perfect' : accuracy >= 70 ? 'great' : 'practice'
    const practicedTopics = Array.from(new Set(
      questions.map((question) => resultTopic(question, competencies, lang)).filter(Boolean),
    ))
    return (
      <main key="results" className="sb-page has-nav">
        <GameTop online={online} tt={tt}>{soundButton}</GameTop>
        <div className="sb-game-main">
          <section className={`sb-game-hero is-results is-${game.key}`}>
            <img src={game.image} alt="" width="122" height="122" />
            <div>
              <h1>{tt(`games.${game.key}.closed`)}</h1>
              <p>{tt('games.summary.' + summaryKey)}</p>
              <p className="sb-game-practiced">{tt('games.summaryPracticed', { game: tt(`games.${game.key}.name`) })}</p>
            </div>
            <span className="sb-game-tags">
              {practicedTopics.map((topic) => <SbTag key={topic}>{topic}</SbTag>)}
            </span>
            {ui.celebrate && <p className="sb-game-earned"><SbIcon name="star" />{tt('games.results.coinsEarned', { coins })}</p>}
          </section>

          <dl className="sb-game-stats">
            <ResultStat label={tt('games.answered')} value={log.length} tone="answered" />
            <ResultStat label={tt('common.correct')} value={correct} tone="correct" />
            <ResultStat label={tt('common.wrong')} value={wrong.length} tone="wrong" />
            <ResultStat label={tt('games.accuracy')} value={`${accuracy}%`} tone="accuracy" />
          </dl>

          <SbMissedReview
            id="game-review-title"
            title={tt('class.reviewMissed')}
            subtitle={tt('games.results.reviewSubtitle')}
            items={wrong.map(({ sessionQuestion, ...entry }, index) => ({
              ...entry,
              key: index,
              tag: resultTopic(sessionQuestion, competencies, lang),
            }))}
            lang={lang}
            tt={tt}
          />

          <div className="sb-game-actions">
            <SbButton variant="sun" full icon="repeat" onClick={() => setStarted(false)}>{tt('games.playAgain')}</SbButton>
            <SbButton variant="ghost" full icon="grid" onClick={backToPicker}>{tt('games.chooseAnother')}</SbButton>
          </div>
        </div>
      </main>
    )
  }

  // ---- Play ----
  const question = localize(round.q, lang)
  const objective = resultTopic(round, competencies, lang)
  const domain = round.domain || 'Number and Algebra'

  return (
    <main key="play" className={`sb-page has-nav sb-game-play ${resultTint(result)}`}>
      <GameTop title={tt(`games.${game.key}.name`)} heading backLabel={tt('common.back')} onBack={() => setLeave(() => openPicker)} online={online} tt={tt}>{soundButton}</GameTop>

      <div className="sb-game-main">
        <div className="sb-game-meta">
          <SbTag tone={domainTone(domain)}>{tt(`domain.${domain}`)}</SbTag>
          {ui.celebrate && <span className="sb-tag is-sun sb-game-coins" role="status"><SbIcon name="star" size={20} />{tt('games.coins')} {coins}</span>}
          {round?.ref && Object.prototype.hasOwnProperty.call(mastery, round.ref) && (
            <div className="sb-game-mastery">
              <span>{tt('common.mastery')}</span>
              <SbMasteryMeter score={score} label={tt('common.mastery')} />
            </div>
          )}
        </div>

        <section ref={questionRef} className={`sb-game-question is-${game.key} ${result === false && ui.shake ? 'answer-shake' : ''}`}>
          {ui.celebrate && <GameTrim trim={game.trim} />}
          <div className="sb-game-question-body">
            <div className="sb-game-question-head">
              <b>{tt('common.question')} {idx + 1} / {questions.length}</b>
              <SbTag icon="person">{tt(`games.${game.key}.actor`)}</SbTag>
            </div>
            {objective && <p className="sb-game-objective"><b>{tt('games.learningObjective')}:</b> {objective}</p>}
            <QuestionText text={question} tt={tt} lang={lang} />
            <QuestionVisual question={question} />
            <div role="status">
              {result !== null && fb && (
                <div className={`sb-game-feedback ${result ? 'is-good' : ''}`}>
                  <SbVerdict correct={result} />
                  <div>
                    <strong>{fb.headline}</strong>
                    {round.solution && <div><RichText>{localize(round.solution, lang)}</RichText></div>}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {!stepsDone ? (
          <StepScaffold item={round} lang={lang} tt={tt} calm={!ui.shake} onComplete={() => setStepsDone(true)} />
        ) : (
          <section className="sb-game-answer">
            {roundOptions ? (
              <>
                <h2 id="game-answer-title">{tt('class.pickAnswer')}</h2>
                <SbChoices
                  ref={choicesRef}
                  aria-labelledby="game-answer-title"
                  options={roundOptions}
                  value={input}
                  result={result}
                  isAnswer={(option) => result !== null && checkAnswer(round, option)}
                  onChoose={(option) => {
                    playButtonSfx()
                    answer.choose(option)
                  }}
                >
                  {(option) => <><ChoiceVisual value={option} /><span>{localizeChoice(option, lang)}</span></>}
                </SbChoices>
              </>
            ) : (
              <SbTextField
                ref={inputRef}
                label={tt('common.yourAnswer')}
                correct={result === true}
                wrong={result === false}
                value={input}
                onChange={(event) => answer.choose(event.target.value)}
                onKeyDown={(event) => event.key === 'Enter' && submit()}
                disabled={result !== null}
                autoComplete="off"
                {...answerKeyboard(round.answer)}
                placeholder={tt('common.answerPlaceholder')}
              />
            )}

            {result === null ? (
              <SbButton full onClick={submit} disabled={!input.trim()}>{tt('common.submitAnswer')}</SbButton>
            ) : !feedbackReady ? (
              <p className="sb-game-wait">{tt('classroom.readSolution')}</p>
            ) : result ? (
              <SbButton ref={actionRef} variant="sun" full iconEnd="arrowRight" onClick={nextRound}>
                {idx + 1 >= questions.length ? tt('common.finish') : tt('common.next')}
              </SbButton>
            ) : (
              <SbButton ref={actionRef} full onClick={tryAgain}>{tt('classroom.retry')}</SbButton>
            )}
          </section>
        )}
      </div>

      {leave && (
        <SbSheet
          variant="dialog"
          title={tt('games.leave.title')}
          icon={<span className="sb-sheet-icon is-warning"><SbIcon name="warning" size={34} /></span>}
          describedBy="game-leave-copy"
          onClose={() => setLeave(null)}
        >
          <p id="game-leave-copy" className="sb-game-leave">{tt('games.leave.body')}</p>
          <div className="sb-game-actions">
            <SbButton full onClick={() => setLeave(null)}>{tt('games.leave.stay')}</SbButton>
            <SbButton
              variant="ghost-danger"
              full
              onClick={() => {
                setLeave(null)
                leave()
              }}
            >
              {tt('games.leave.go')}
            </SbButton>
          </div>
        </SbSheet>
      )}
    </main>
  )
}

// Main views show the games brand; the others pass onBack and a title.
function GameTop({ title, heading = false, backLabel, onBack, online, tt, children }) {
  const Title = heading ? 'h1' : 'p'
  return (
    <header className="sb-top">
      {onBack ? (
        <>
          <SbBackButton label={backLabel} title={backLabel} onClick={onBack} />
          <Title className="sb-game-title">{title}</Title>
        </>
      ) : (
        <span className="sb-brand sb-game-brand"><Mascot size={40} scene="play" alt="" />{tt('games.title')}</span>
      )}
      <div className="sb-top-end">
        <SbNetStatus online={online} tt={tt} />
        {children}
      </div>
    </header>
  )
}

// The edge along the top of a question card: awning, leaves, roof tiles or bunting.
function GameTrim({ trim: { path, colors, line } }) {
  return (
    <svg className="sb-game-trim" viewBox="0 0 350 34" preserveAspectRatio="none" aria-hidden="true">
      {line && <path d="M0 3h350" stroke="#1a1b2b" strokeWidth="2" />}
      {Array.from({ length: 7 }, (_, i) => <path key={i} d={path} transform={`translate(${i * 50})`} fill={colors[i % colors.length]} />)}
    </svg>
  )
}

function GameTags({ game, tt }) {
  return (
    <span className="sb-game-tags">
      {game.badgeKeys.map((key) => <SbTag key={key}>{tt('games.badge.' + key)}</SbTag>)}
    </span>
  )
}

function ResultStat({ label, value, tone }) {
  return (
    <div className={`is-${tone}`}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}

function resultTopic(question, competencies, lang) {
  if (!question) return ''
  const competency = competencies.find((item) => item.ref === question.ref)
  const competencyText = localize(competency?.competency ?? question.title, lang)
  return topicTitleLocalized(question.ref, competencyText, lang)
}
