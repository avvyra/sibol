import { useEffect, useRef, useState } from 'react'
import { get, set } from 'idb-keyval'
import { RichText } from '../ui/Primitives.jsx'
import { Mascot } from '../ui/Mascot.jsx'
import {
  domainTone, SbBackButton, SbButton, SbCard, SbChip, SbChoice, SbIcon, SbMasteryMeter, SbMessage, SbNetStatus, SbTag, SbTextField,
} from '../ui/sb/index.js'
import { checkAnswer, choiceOptions } from '../lib/check.js'
import { feedbackFor, vibrateCorrect, vibrateWrong } from '../lib/feedback.js'
import { recordAttempt } from '../lib/history.js'
import { makeT, localize, localizeChoice } from '../lib/i18n.js'
import { sfx, playButtonSfx } from '../lib/sound.js'
import StepScaffold from '../ui/StepScaffold.jsx'
import { prepareQuestionSession } from '../lib/question-session.js'
import { ChoiceVisual, QuestionVisual } from '../ui/LearningVisual.jsx'
import { topicTitleLocalized } from '../lib/topics.js'
import { modeUi } from '../lib/mode-ui.js'
import { revealSoon } from '../lib/scroll.js'
import Generating from './Generating.jsx'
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

export default function Games({ online = true, grade = 6, competencies = [], mastery = {}, lang = 'taglish', mode = 'none', onAnswered = async () => {}, soundButton }) {
  const tt = makeT(lang)
  const ui = modeUi(mode)
  const [gameKey, setGameKey] = useState(null)
  const [started, setStarted] = useState(false)
  const [count, setCount] = useState(10)
  const [questions, setQuestions] = useState([])
  const [idx, setIdx] = useState(0)
  const [input, setInput] = useState('')
  const [result, setResult] = useState(null)
  const [fb, setFb] = useState(null)
  const [coins, setCoins] = useState(0)
  const [streak, setStreak] = useState(0)
  const [answered, setAnswered] = useState(0)
  const [log, setLog] = useState([])
  const [feedbackReady, setFeedbackReady] = useState(false)
  const [attemptRecorded, setAttemptRecorded] = useState(false)
  const [stepsDone, setStepsDone] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [questionSource, setQuestionSource] = useState('bundled')
  const completionSaved = useRef(false)
  const inputRef = useRef(null)
  const startingRef = useRef(false)
  const questionRef = useRef(null)
  const actionRef = useRef(null)

  const game = GAMES.find((g) => g.key === gameKey) ?? null
  const round = questions[idx]
  const roundOptions = choiceOptions(round)
  const done = started && questions.length > 0 && idx >= questions.length
  const score = round?.ref ? mastery[round.ref] ?? 0 : 0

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
    if (!game || startingRef.current) return
    startingRef.current = true
    setGenerating(true)
    try {
      const session = await prepareQuestionSession({
        grade,
        mode: 'game',
        scope: { key: `game:${game.key}`, game: game.gameTag },
        count,
        language: lang,
        mastery,
        connectivity: online,
        competencies,
      })
      const nextQuestions = session.questions
      setQuestions(nextQuestions)
      setQuestionSource(session.source)
      setStarted(true)
      setIdx(0)
      setInput('')
      setResult(null)
      setFb(null)
      setCoins(0)
      setStreak(0)
      setAnswered(0)
      setLog([])
      setFeedbackReady(false)
      setAttemptRecorded(false)
      setStepsDone(!(nextQuestions[0]?.steps?.length > 0))
      completionSaved.current = false
    } finally {
      startingRef.current = false
      setGenerating(false)
    }
  }

  function backToPicker() {
    setGameKey(null)
    setStarted(false)
  }

  async function submit() {
    if (result !== null || !input.trim()) return
    const locRound = { ...round, q: localize(round.q, lang), solution: localize(round.solution, lang) }
    const ok = checkAnswer(round, input)
    const f = feedbackFor(locRound, ok, lang, idx)
    setResult(ok)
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
    setInput('')
    setResult(null)
    setFb(null)
    setFeedbackReady(false)
    setAttemptRecorded(false)
  }

  function tryAgain() {
    setInput('')
    setResult(null)
    setFb(null)
    setFeedbackReady(false)
    window.setTimeout(() => inputRef.current?.focus(), 0)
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
        <GameTop online={online} tt={tt}>{soundButton}</GameTop>
        <div className="sb-game-main">
          <div className="sb-game-intro">
            <h1>{tt('games.pick')}</h1>
            <p>{tt('games.pickSub')}</p>
          </div>
          <SbMessage tone="tip" icon="game">{tt('games.pickNote')}</SbMessage>
          {GAMES.map((g) => (
            <button
              key={g.key}
              type="button"
              onClick={() => {
                playButtonSfx()
                setGameKey(g.key)
              }}
              className={`sb-game-pick is-${g.key}`}
            >
              <span className="sb-game-pick-head">
                <img src={g.image} alt="" width="105" height="105" />
                <span><strong>{tt(`games.${g.key}.name`)}</strong><span>{tt(`games.${g.key}.tagline`)}</span></span>
              </span>
              <span className="sb-game-pick-foot">
                <GameTags game={g} tt={tt} />
                <SbIcon name="arrowRight" size={26} />
              </span>
            </button>
          ))}
        </div>
      </main>
    )
  }

  if (generating) return <Generating key="preparing" lang={lang} className="has-nav" art={<Mascot size={236} scene="play" alt="" />} />

  // ---- Start screen ----
  if (!started) {
    return (
      <main key="setup" className="sb-page has-nav">
        <GameTop title={tt('games.title')} backLabel={tt('games.chooseAnother')} onBack={openPicker} online={online} tt={tt}>{soundButton}</GameTop>
        <div className="sb-game-main">
          <section className={`sb-game-hero is-${game.key}`}>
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

          {wrong.length > 0 && (
            <section className="sb-game-review" aria-labelledby="game-review-title">
              <div>
                <h2 id="game-review-title">{tt('class.reviewMissed')}</h2>
                <p>{tt('games.results.reviewSubtitle')}</p>
              </div>
              {wrong.map((answer, index) => (
                <MissedAnswerCard
                  key={`${answer.sessionQuestion?.ref ?? 'question'}-${index}`}
                  answer={answer}
                  topic={resultTopic(answer.sessionQuestion, competencies, lang)}
                  lang={lang}
                  tt={tt}
                />
              ))}
            </section>
          )}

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
  const parsed = parseStatementQuestion(question)
  const objective = resultTopic(round, competencies, lang)
  const domain = round.domain || 'Number and Algebra'

  return (
    <main key="play" className="sb-page has-nav sb-game-play">
      <GameTop title={tt(`games.${game.key}.name`)} heading backLabel={tt('common.back')} onBack={openPicker} online={online} tt={tt}>{soundButton}</GameTop>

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
            {parsed ? (
              <div className="sb-game-q"><p>Is this statement correct?</p><p>{parsed.statement}</p></div>
            ) : (
              <div className="sb-game-q"><RichText>{question}</RichText></div>
            )}
            <QuestionVisual question={question} />
            <div role="status">
              {result !== null && fb && (
                <div className={`sb-game-feedback ${result ? 'is-good' : ''}`}>
                  <SbIcon name={!result ? 'bulb' : ui.celebrate ? 'star' : 'check'} />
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
                <div role="radiogroup" aria-labelledby="game-answer-title">
                  {roundOptions.map((option, index) => (
                    <SbChoice
                      key={`${String(option)}-${index}`}
                      checked={input === option}
                      result={result}
                      answer={result !== null && checkAnswer(round, option)}
                      disabled={result !== null}
                      onClick={() => {
                        playButtonSfx()
                        setInput(option)
                      }}
                    >
                      <ChoiceVisual value={option} />
                      <span>{localizeChoice(option, lang)}</span>
                    </SbChoice>
                  ))}
                </div>
              </>
            ) : (
              <SbTextField
                ref={inputRef}
                label={tt('common.yourAnswer')}
                correct={result === true}
                wrong={result === false}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => event.key === 'Enter' && result === null && submit()}
                disabled={result !== null}
                inputMode="decimal"
                pattern="[0-9.]*"
                placeholder={tt('common.answerPlaceholder')}
              />
            )}

            {result === null ? (
              <SbButton full onClick={submit} disabled={!input.trim()}>{tt(`games.${game.key}.action`)}</SbButton>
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

function parseStatementQuestion(text) {
  const match = text.match(/^Is this (?:solution|statement) correct\? (.+?)\s+Proposed answer:\s+(.+)$/)
  if (!match) return null
  const body = match[1].replace(/\.$/, '')
  const answer = match[2]
  let statement = buildStatement(body, answer)
  return { statement }
}

function buildStatement(body, answer) {
  // "Compute [mentally]: X" → "X = answer"
  const computeLeadMatch = body.match(/^Compute(?: mentally)?:\s*(.+)/)
  if (computeLeadMatch) return `${computeLeadMatch[1]} = ${answer}`

  // "..., compute X" embedded (e.g. "At a sari-sari store, compute ₱72.46 - ₱17.37")
  const computeEmbedMatch = body.match(/,\s*compute\s+(.+)$/i)
  if (computeEmbedMatch) return `${computeEmbedMatch[1]} = ${answer}`

  // "Name [thing]" → "The [answer] is [thing]."
  const nameMatch = body.match(/^Name (.+)/)
  if (nameMatch) return `The ${answer} is ${nameMatch[1].toLowerCase().replace(/\.$/, '')}.`

  // "Find/Calculate/Estimate [property]" → body = answer
  const findMatch = body.match(/^(?:Find|Calculate|Estimate)\s+(.+)/i)
  if (findMatch) return `${body.replace(/\.$/, '')} = ${answer}`

  // Question-form body (ends with "?") → drop only the trailing question, keep any leading context
  if (body.trim().endsWith('?')) {
    const sentences = body.trim().split(/(?<=[.!?])\s+/)
    const context = sentences.slice(0, -1).join(' ')
    return context ? `${context} ${answer}` : answer
  }

  // "What is [X]?" / "Which [X]?" / "Does [X]?" → "[Answer]" (concise)
  const whatMatch = body.match(/(?:What|Which|How|Does|Do|Is|Are|Can)\s+.+\?/)
  if (whatMatch) return answer

  // Math-result verbs → body = answer
  const mathVerbMatch = body.match(/^(?:Round|Convert|Divide|Evaluate|Reduce|Express|Rewrite)\s+.+/i)
  if (mathVerbMatch) return `${body.replace(/[.!]$/, '')} = ${answer}`

  // Default: body as context + answer as statement (always readable)
  return `${body.replace(/[.!]$/, '')}. ${answer}`
}

function ResultStat({ label, value, tone }) {
  return (
    <div className={`is-${tone}`}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}

function MissedAnswerCard({ answer, topic, lang, tt }) {
  return (
    <SbCard as="article" className="sb-game-missed">
      <div className="sb-game-missed-head">
        <SbTag tone="cheek" icon="repeat">{tt('games.results.needsReview')}</SbTag>
        {topic && <SbTag>{topic}</SbTag>}
      </div>
      <h3><RichText>{answer.q}</RichText></h3>
      <dl>
        <div className="is-wrong"><dt>{tt('common.yourAnswer')}</dt><dd>{answer.your ? localizeChoice(answer.your, lang) : '—'}</dd></div>
        <div><dt>{tt('common.correctAnswer')}</dt><dd>{localizeChoice(answer.answer, lang)}</dd></div>
      </dl>
      {answer.solution && <SbMessage tone="tip" title={tt('common.explanation')}><RichText>{answer.solution}</RichText></SbMessage>}
    </SbCard>
  )
}

function resultTopic(question, competencies, lang) {
  if (!question) return ''
  const competency = competencies.find((item) => item.ref === question.ref)
  const competencyText = localize(competency?.competency ?? question.title, lang)
  return topicTitleLocalized(question.ref, competencyText, lang)
}
