import { useEffect, useMemo, useRef, useState } from 'react'
import { RichText } from '../ui/Primitives.jsx'
import { Mascot } from '../ui/Mascot.jsx'
import MicMeter from '../ui/MicMeter.jsx'
import { revealSoon } from '../lib/scroll.js'
import { checkAnswer, choiceOptions } from '../lib/check.js'
import { speak, stopSpeaking, pauseSpeaking, resumeSpeaking, isSpeechSupported } from '../lib/speech.js'
import { askTeacherGabay, SOURCE } from '../lib/tutor.js'
import { speechLang } from '../lib/lang.js'
import { makeT, localize, localizeChoice } from '../lib/i18n.js'
import { feedbackFor, vibrateCorrect, vibrateWrong } from '../lib/feedback.js'
import { recordAttempt } from '../lib/history.js'
import { topicTitleLocalized } from '../lib/topics.js'
import {
  masteryStage, resultTint, SbBubble, SbButton, SbCard, SbChoice, SbGaboButton, SbIcon, SbIconButton, SbMasteryMeter, SbMessage, SbNetStatus,
  SbPlant, SbSheet, SbTag, SbTextField, SbVerdict, useKeyboardSpace,
} from '../ui/sb/index.js'
import StepScaffold from '../ui/StepScaffold.jsx'
import { ChoiceVisual, QuestionVisual } from '../ui/LearningVisual.jsx'
import { visualKeyForCompetency } from '../lib/visual-assets.js'
import { lessonTeaching } from '../lib/lesson-teaching.js'
import { sfx } from '../lib/sound.js'
import { stripMarkdown } from '../lib/strip-markdown.js'
import './Classroom.css'
import ThinkingIndicator from '../ui/ThinkingIndicator.jsx'
import { modeUi } from '../lib/mode-ui.js'
import ReadAloudText from '../ui/ReadAloudText.jsx'
import {
  createRecognizer,
  isRecognitionSupported,
  createGeminiRecorder,
  isMediaRecorderSupported,
} from '../lib/voicein.js'

const SOURCE_KEY = {
  [SOURCE.NANO]: 'class.source.nano',
  [SOURCE.LOCAL]: 'class.source.local',
  [SOURCE.EDGE]: 'class.source.edge',
  [SOURCE.ONLINE]: 'class.source.online',
  [SOURCE.CACHED]: 'class.source.cached',
}

const TABS = [
  { key: 'explain', tkey: 'class.tab.explain' },
  { key: 'example', tkey: 'class.tab.example' },
  { key: 'practice', tkey: 'class.tab.practice' },
]

const plain = stripMarkdown

function uniqueIncorrectAnswers(answers = []) {
  const byQuestion = new Map()
  answers.forEach((answer) => {
    byQuestion.set(answer.q, answer)
  })
  return [...byQuestion.values()].filter((answer) => !answer.correct)
}

export default function Classroom({ competency, questions, questionSource = 'bundled', score, answered = false, online, lang = 'taglish', mode, onLang, onAnswered, onExit }) {
  const c = useMemo(() => ({ ...competency, items: questions?.length ? questions : competency.items }), [competency, questions])
  const teaching = useMemo(() => lessonTeaching(c), [c])
  const tt = makeT(lang)
  const [tab, setTab] = useState('explain')
  const [unlockedStep, setUnlockedStep] = useState(0)
  const [explanationComplete, setExplanationComplete] = useState(false)
  const [exampleComplete, setExampleComplete] = useState(false)
  const [teacherOpen, setTeacherOpen] = useState(false)

  const [idx, setIdx] = useState(0)
  const [input, setInput] = useState('')
  const [result, setResult] = useState(null) // null | true | false
  const [done, setDone] = useState(false)
  const [correctCount, setCorrectCount] = useState(0)
  const [answers, setAnswers] = useState([]) // session log for the summary
  const [fb, setFb] = useState(null) // feedbackFor() of the current item
  const [paused, setPaused] = useState(false)
  const [nudge, setNudge] = useState(null) // 'needAnswer' | 'needNumber' | null — gentle input validation
  const [feedbackReady, setFeedbackReady] = useState(false)
  const [avatarState, setAvatarState] = useState('nova-idle')
  const [showCorrectOverlay, setShowCorrectOverlay] = useState(false)
  const [stepsDone, setStepsDone] = useState(!(c.items[0]?.steps?.length > 0))
  const inputRef = useRef(null)
  const actionRef = useRef(null)
  const panelRef = useRef(null)
  const pageRef = useRef(null)
  // Ask Teacher scrolls its form into view inside the sheet.
  const askRef = useRef(null)
  const replyRef = useRef(null)
  const contentEndRef = useRef(null)
  useKeyboardSpace(pageRef)

  // --- Teacher Gabo live tutor ---
  const [askOpen, setAskOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const [reply, setReply] = useState(null)
  const [thinking, setThinking] = useState(false)
  const ui = modeUi(mode)
  const [listening, setListening] = useState(false)
  const [transcribing, setTranscribing] = useState(false)
  const [micError, setMicError] = useState(false)
  const recRef = useRef(null)

  const item = c.items[idx]
  const itemOptions = choiceOptions(item)
  const completionIncorrectAnswers = useMemo(() => uniqueIncorrectAnswers(answers), [answers])
  const completionCorrectCount = Math.max(0, c.items.length - completionIncorrectAnswers.length)

  useEffect(() => {
    setStepsDone(!(item?.steps?.length > 0))
  }, [item])

  useEffect(() => {
    setTab('explain')
    setUnlockedStep(0)
    setExplanationComplete(false)
    setExampleComplete(false)
    setTeacherOpen(false)
    setAskOpen(false)
  }, [c.ref])

  useEffect(() => {
    if (tab === 'practice') return undefined
    const target = contentEndRef.current
    if (!target) return undefined

    const markComplete = () => {
      if (tab === 'explain') setExplanationComplete(true)
      if (tab === 'example') setExampleComplete(true)
    }

    if (typeof IntersectionObserver === 'undefined') {
      markComplete()
      return undefined
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) markComplete()
      },
      { threshold: 1, rootMargin: '0px 0px -4% 0px' },
    )
    observer.observe(target)
    return () => observer.disconnect()
  }, [tab])

  // What Teacher Gabo "says" — drives both the bubble and voice-out.
  const bubble = useMemo(() => {
    if (tab === 'explain') return tt('class.bubble.explain')
    if (tab === 'example') return localize(teaching.example.teacherLine, lang)
    if (done) return tt('class.bubble.done', { correct: completionCorrectCount, total: c.items.length })
    if (result !== null && fb) return fb.ok ? fb.headline : `${fb.headline} ${plain(fb.body)}`
    return tt('class.bubble.intro', { n: idx + 1, total: c.items.length })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, lang, c, teaching, done, result, fb, idx, completionCorrectCount])

  const practiceGuidance = tt('class.bubble.practiceHelp', { n: idx + 1, total: c.items.length })
  const teacherDialogue = reply?.text ? plain(reply.text) : tab === 'practice' ? practiceGuidance : bubble

  // Auto read aloud whenever Gabo's line changes (voice-out, works offline).
  useEffect(() => {
    setPaused(false)
    // Pakinig reads the new question itself (ReadAloudText); don't talk over it.
    if (ui.autoRead && tab === 'practice' && result === null) return undefined
    speak(bubble, { lang, rate: ui.readRate, mode })
    return () => stopSpeaking()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bubble])

  function selectLessonTab(nextTab, index) {
    if (index > unlockedStep) return
    setTab(nextTab)
    setAskOpen(false)
    setReply(null)
    setTeacherOpen(false)
    window.setTimeout(() => {
      panelRef.current?.scrollIntoView({
        behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        block: 'start',
      })
    }, 0)
  }

  function advanceLesson(nextTab, index) {
    setUnlockedStep((current) => Math.max(current, index))
    setTab(nextTab)
    setAskOpen(false)
    setReply(null)
    setTeacherOpen(false)
    window.setTimeout(() => {
      panelRef.current?.scrollIntoView({
        behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        block: 'start',
      })
    }, 0)
  }

  useEffect(() => {
    if (askOpen) revealSoon(askRef)
  }, [askOpen])

  useEffect(() => {
    if (reply) revealSoon(replyRef, 'nearest')
  }, [reply])

  function toggleTeacher() {
    setTeacherOpen((current) => !current)
    if (teacherOpen) setAskOpen(false)
  }

  async function submit() {
    if (result !== null) return
    // Validation: don't let an empty / meaningless answer count as an attempt.
    if (!input.trim()) {
      setNudge('needAnswer')
      return
    }
    if (!itemOptions && item.type === 'numeric' && !/\d/.test(input)) {
      setNudge('needNumber')
      return
    }
    setNudge(null)
    const locItem = { ...item, q: localize(item.q, lang), solution: localize(item.solution, lang) }
    const ok = checkAnswer(item, input)
    const f = feedbackFor(locItem, ok, lang, idx)
    setResult(ok)
    setFb(f)
    if (ui.sfx) sfx(ok ? 'correct' : 'wrong')
    if (ok) vibrateCorrect()
    else vibrateWrong()
    setAvatarState(ok ? 'nova-correct' : 'nova-wrong')
    setShowCorrectOverlay(ok && ui.celebrate)
    setFeedbackReady(false)
    window.setTimeout(() => setAvatarState('nova-idle'), ok ? 1500 : 500)
    window.setTimeout(() => setShowCorrectOverlay(false), 1500)
    window.setTimeout(() => {
      setFeedbackReady(true)
      window.setTimeout(() => actionRef.current?.focus(), 0)
    }, Math.max(2000, ok ? 1500 : 500))
    if (ok) setCorrectCount((n) => n + 1)
    const entry = { q: locItem.q, your: input.trim(), answer: item.answer, correct: ok, solution: locItem.solution }
    setAnswers((a) => [...a, entry])
    recordAttempt({ ref: item.ref ?? c.ref, q: locItem.q, your: input.trim(), answer: item.answer, correct: ok, feedback: ok ? f.headline : f.body, source: item.source ?? questionSource })
    onAnswered(c.ref, ok)
  }

  function next() {
    if (idx + 1 >= c.items.length) {
      setDone(true)
      return
    }
    setIdx((i) => i + 1)
    setInput('')
    setResult(null)
    setFb(null)
    setNudge(null)
    setFeedbackReady(false)
  }

  function tryAgain() {
    setInput('')
    setResult(null)
    setFb(null)
    setNudge(null)
    setFeedbackReady(false)
    window.setTimeout(() => inputRef.current?.focus(), 0)
  }

  function restart() {
    setIdx(0)
    setInput('')
    setResult(null)
    setFb(null)
    setNudge(null)
    setDone(false)
    setCorrectCount(0)
    setAnswers([])
    setTab('practice')
  }

  function togglePause() {
    if (paused) {
      resumeSpeaking()
      setPaused(false)
    } else {
      pauseSpeaking()
      setPaused(true)
    }
  }

  async function askGabay(q) {
    const text = (q ?? question).trim()
    if (!text || thinking) return
    setThinking(true)
    setReply(null)
    stopSpeaking()
    try {
      const r = await askTeacherGabay(text, c.ref, lang, mode)
      setReply(r)
      speak(plain(r.text), { lang, rate: ui.readRate, mode })
    } catch {
      setReply({ text: tt('class.askError'), source: SOURCE.CACHED })
    } finally {
      setThinking(false)
    }
  }

  function startWebSpeech() {
    let heard = false
    const done = () => {
      setListening(false)
      setTranscribing(false)
      if (!heard) setMicError(true)
    }
    const rec = createRecognizer({
      lang: speechLang(lang),
      onResult: (text) => {
        heard = Boolean(text.trim())
        setTranscribing(false)
        if (!heard) return
        setQuestion(text)
        askGabay(text)
      },
      onError: done,
      onEnd: done,
    })
    if (!rec) {
      done()
      return
    }
    recRef.current = rec
    setListening(true)
    rec.start()
  }

  function toggleMic() {
    if (listening) {
      // Voice cue so the learner isn't left in silence while we transcribe.
      setTranscribing(true)
      speak(tt('class.listeningShort'), { lang, mode })
      recRef.current?.stop()
      return
    }

    setMicError(false)
    // Browser speech recognition first, started inside the tap: iOS refuses one
    // started after an await. Gemini used to go first, but no deployment has a
    // working /api/transcribe (the hub has no such route, Vercel no credentials),
    // and starting Web Speech after the failed upload lost what the learner said.
    if (isRecognitionSupported()) {
      startWebSpeech()
      return
    }
    if (online && isMediaRecorderSupported()) {
      const rec = createGeminiRecorder({
        onStart: () => setListening(true),
        onResult: (text) => {
          setTranscribing(false)
          setQuestion(text)
          askGabay(text)
        },
        onError: () => {
          setTranscribing(false)
          setMicError(true)
        },
        onEnd: () => {
          setListening(false)
          setTranscribing(false)
        },
      })
      if (rec) {
        recRef.current = rec
        rec.start()
      }
    }
  }

  useEffect(() => () => recRef.current?.stop(), [])

  const lessonTitle = topicTitleLocalized(c.ref, c.competency, lang)
  const lessonSupport = localize(c.competency, lang)
  const gaboButton = (
    <SbGaboButton
      className={avatarState}
      onClick={toggleTeacher}
      aria-haspopup="dialog"
      aria-expanded={teacherOpen}
      label={teacherOpen ? tt('class.teacherClose') : tt('class.teacherOpen')}
    />
  )
  const masteryRow = answered && (
    <div className="sb-class-mastery">
      <span>{tt('common.mastery')}</span>
      <SbMasteryMeter score={score} label={tt('common.mastery')} />
    </div>
  )

  return (
    <div ref={pageRef} className={`sb-page sb-classroom ${resultTint(tab === 'practice' && !done ? result : null)}`}>
      {/* inert: while Teacher Gabo's sheet is open, nothing behind it can take focus. */}
      <div className="sb-class" inert={teacherOpen}>
        <header className="sb-top">
          <SbButton variant="ghost" small sound={false} icon="back" onClick={onExit}>{tt('common.exit')}</SbButton>
          <SbNetStatus online={online} tt={tt} />
        </header>

        <main className="sb-class-main">
          <div className="sb-class-title">
            <SbTag tone="sky">{tt(`domain.${c.domain}`)}</SbTag>
            <h1>{lessonTitle}</h1>
            {lessonSupport && lessonSupport !== lessonTitle && <p>{lessonSupport}</p>}
          </div>

          <div className="sb-parts is-class" role="tablist" aria-label={tt('class.lessonSections')}>
            {TABS.map((entry, index) => {
              const locked = index > unlockedStep
              const active = tab === entry.key
              return (
                <button
                  key={entry.key}
                  type="button"
                  role="tab"
                  id={`sb-class-tab-${entry.key}`}
                  aria-selected={active}
                  aria-controls={active ? 'sb-class-panel' : undefined}
                  disabled={locked}
                  title={locked ? tt('class.tabLocked') : undefined}
                  onClick={() => selectLessonTab(entry.key, index)}
                  className={index < unlockedStep ? 'is-done' : ''}
                >
                  <span>
                    {locked && <SbIcon name="lock" size={16} />}
                    {!active && index < unlockedStep && <SbIcon name="check" size={18} />}
                    {tt(entry.tkey)}
                  </span>
                </button>
              )
            })}
          </div>

          {tab === 'practice' && masteryRow}

          <div ref={panelRef} id="sb-class-panel" className="sb-class-panel" role="tabpanel" aria-labelledby={`sb-class-tab-${tab}`}>
            {tab === 'explain' && (
              <SbCard as="section" tone="board" className="sb-class-idea">
                <h2><SbIcon name="bulb" size={28} />{tt('class.keyIdea')}</h2>
                <p>{localize(teaching.explanation, lang)}</p>
                <span ref={contentEndRef} className="sb-class-end" aria-hidden="true" />
              </SbCard>
            )}

            {tab === 'example' && (
              <SbCard as="section" tone="board" className="sb-class-example">
                {c.visual && <div className="sb-class-drawing" dangerouslySetInnerHTML={{ __html: c.visual }} />}
                <QuestionVisual question={localize(teaching.example.prompt, lang)} assetKey={visualKeyForCompetency(c)} dark />
                <h2>{localize(teaching.example.prompt, lang)}</h2>
                <ol>
                  {teaching.example.steps.map((step, stepIndex) => (
                    <li key={stepIndex}><b aria-hidden="true">{stepIndex + 1}</b><span>{localize(step, lang)}</span></li>
                  ))}
                </ol>
                <p className="sb-class-solved">{localize(teaching.example.answer, lang)}</p>
                <span ref={contentEndRef} className="sb-class-end" aria-hidden="true" />
              </SbCard>
            )}

            {tab === 'practice' && done && (
              <Summary incorrectAnswers={completionIncorrectAnswers} correctCount={completionCorrectCount} total={c.items.length} lang={lang} />
            )}

            {tab === 'practice' && !done && (
              <SbCard as="section" tone="board" className={`sb-class-question ${result === false && ui.shake ? 'answer-shake' : ''}`}>
                <div className="sb-class-count">
                  <b>{ui.questionCounter ? tt('class.questionCount', { n: idx + 1, total: c.items.length }) : tt('class.quickChallenge')}</b>
                  <span
                    role="progressbar"
                    aria-label={`${tt('common.question')} ${idx + 1} / ${c.items.length}`}
                    aria-valuemin="1"
                    aria-valuemax={c.items.length}
                    aria-valuenow={idx + 1}
                  >
                    {Array.from({ length: c.items.length }, (_, leafIndex) => (
                      <i key={leafIndex} className={leafIndex <= idx ? 'is-on' : ''} aria-hidden="true" />
                    ))}
                  </span>
                </div>

                {ui.highlight ? (
                  <ReadAloudText
                    text={localize(item.q, lang)}
                    lang={lang}
                    mode={mode}
                    tt={tt}
                    autoRead={ui.autoRead}
                    defaultRate={ui.readRate}
                    className="sb-class-q"
                  />
                ) : (
                  <p className="sb-class-q">{localize(item.q, lang)}</p>
                )}
                <QuestionVisual question={localize(item.q, lang)} dark />

                <div role="status">
                  {result !== null && fb && (
                    <div className={`sb-class-feedback ${fb.ok ? 'is-good' : ''}`}>
                      <SbVerdict correct={fb.ok} />
                      <div>
                        <strong>{fb.headline}</strong>
                        {!fb.ok && <p><RichText>{fb.body}</RichText></p>}
                      </div>
                    </div>
                  )}
                </div>

                {showCorrectOverlay && (
                  <div className="sb-class-flash" aria-hidden="true"><SbPlant stage={3} size={72} /><strong>{tt('3d.board.correct')}</strong></div>
                )}
              </SbCard>
            )}
          </div>

          {tab === 'practice' && !done && (itemOptions || stepsDone) && (
            itemOptions ? (
              <section className="sb-class-answer" aria-label={tt('class.pickAnswer')}>
                <p>{tt('class.pickAnswer')}</p>
                <div role="radiogroup" aria-label={tt('class.pickAnswer')}>
                  {itemOptions.map((opt) => (
                    <SbChoice
                      key={opt}
                      checked={input === opt}
                      result={result}
                      disabled={result !== null}
                      onClick={() => {
                        if (result === null) {
                          setInput(opt)
                          setNudge(null)
                        }
                      }}
                    >
                      <ChoiceVisual value={opt} />
                      <span>{localizeChoice(opt, lang)}</span>
                    </SbChoice>
                  ))}
                </div>
                {nudge && <p className="sb-field-error" role="alert"><SbIcon name="info" size={22} />{tt('common.' + nudge)}</p>}
              </section>
            ) : (
              <SbTextField
                ref={inputRef}
                label={tt('common.yourAnswer')}
                error={nudge && tt('common.' + nudge)}
                correct={result === true}
                wrong={result === false}
                value={input}
                onChange={(e) => {
                  setInput(e.target.value)
                  if (nudge) setNudge(null)
                }}
                onKeyDown={(e) => e.key === 'Enter' && (result === null ? submit() : next())}
                disabled={result !== null}
                placeholder={tt('common.answerPlaceholder')}
                inputMode="decimal"
                pattern="[0-9.]*"
              />
            )
          )}

          {tab === 'practice' && !done && !stepsDone && !itemOptions && (
            <StepScaffold item={item} lang={lang} tt={tt} calm={!ui.shake} size={ui.bigSteps ? 'large' : 'normal'} onComplete={() => setStepsDone(true)} />
          )}

          {tab !== 'practice' && (
            <div className="sb-class-study">
              <div className="sb-class-gabo">{gaboButton}<SbBubble as="p">{teacherDialogue}</SbBubble></div>
              <div className="sb-class-next">
                {masteryRow}
                {tab === 'explain' ? (
                  <SbButton variant="sun" full iconEnd="arrowRight" onClick={() => advanceLesson('example', 1)} disabled={!explanationComplete}>
                    {tt('common.next')}
                  </SbButton>
                ) : (
                  <SbButton variant="sun" full iconEnd="arrowRight" onClick={() => advanceLesson('practice', 2)} disabled={!exampleComplete}>
                    {tt('class.readyPractice')}
                  </SbButton>
                )}
              </div>
            </div>
          )}
        </main>

        {tab === 'practice' && done && (
          <footer className="sb-class-bar">
            <SbButton variant="ghost" icon="repeat" onClick={restart}>{tt('class.repeat')}</SbButton>
            <SbButton onClick={onExit}>{tt('common.done')}</SbButton>
          </footer>
        )}
        {tab === 'practice' && !done && (itemOptions || stepsDone) && (
          <footer className="sb-class-bar">
            {result === null ? (
              <SbButton onClick={submit} disabled={!input.trim()}>{tt('class.answer')}</SbButton>
            ) : !feedbackReady ? (
              <p className="sb-class-wait">{tt('classroom.readSolution')}</p>
            ) : result ? (
              <SbButton ref={actionRef} variant="sun" onClick={next}>{idx + 1 >= c.items.length ? tt('common.finish') : tt('common.next')}</SbButton>
            ) : (
              <SbButton ref={actionRef} onClick={tryAgain}>{tt('classroom.retry')}</SbButton>
            )}
            {gaboButton}
          </footer>
        )}
      </div>

      {teacherOpen && (
        <SbSheet
          className="sb-ask"
          title={tt('class.teacherName')}
          icon={<Mascot size={44} pose="head" alt="" />}
          closeLabel={tt('class.teacherClose')}
          onClose={() => {
            setTeacherOpen(false)
            setAskOpen(false)
          }}
        >
          <SbBubble as="p">{tab === 'practice' ? practiceGuidance : tt('class.helpPrompt')}</SbBubble>

          <div className="sb-ask-voice">
            <SbButton
              variant="ghost"
              small
              sound={false}
              icon="ear"
              disabled={!isSpeechSupported()}
              onClick={() => {
                setPaused(false)
                speak(teacherDialogue, { lang, rate: ui.readRate, mode })
              }}
            >
              {tt('class.listenAgain')}
            </SbButton>
            <SbButton variant="ghost" small sound={false} icon={paused ? 'play' : 'pause'} disabled={!isSpeechSupported()} onClick={togglePause}>
              {paused ? tt('class.play') : tt('class.pause')}
            </SbButton>
          </div>

          <SbButton full sound={false} icon="hand" onClick={() => setAskOpen((current) => !current)} aria-expanded={askOpen}>
            {tt('class.raiseHand')}
          </SbButton>

          {askOpen && (
            <div ref={askRef} className="sb-ask-form">
              <div className="sb-ask-row">
                <input
                  type="text"
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  onKeyDown={(event) => event.key === 'Enter' && askGabay()}
                  placeholder={tt('class.askPlaceholder')}
                  aria-label={tt('class.askPlaceholder')}
                  className="sb-input"
                />
                {(isRecognitionSupported() || isMediaRecorderSupported()) && (
                  <SbIconButton
                    icon="mic"
                    label={listening ? tt('class.micStop') : online ? tt('class.speak') : tt('class.micOfflineTitle')}
                    title={online ? tt('class.speak') : tt('class.micOfflineTitle')}
                    className={listening ? 'is-listening' : ''}
                    onClick={toggleMic}
                    disabled={!online}
                  />
                )}
              </div>
              {listening && <div className="sb-ask-listen"><MicMeter active={listening} label={tt('class.micListening')} /></div>}
              {transcribing && <p role="status">{tt('class.listening')}</p>}
              {micError && !listening && <SbMessage tone="error">{tt('class.micError')}</SbMessage>}
              {!online && <SbMessage tone="tip" icon="info">{tt('class.offlineNote')}</SbMessage>}
              <SbButton variant="sun" full onClick={() => askGabay()} disabled={thinking}>{tt('class.ask')}</SbButton>
              {thinking && <ThinkingIndicator text={tt('class.thinking')} mode={mode} />}
              <div ref={replyRef} aria-live="polite">
                {reply && (
                  <SbCard className="sb-ask-reply">
                    <small>
                      <SbIcon name={reply.source === SOURCE.CACHED ? 'book' : 'laptop'} size={18} />
                      {(reply.source && tt(SOURCE_KEY[reply.source])) || ''} {reply.fromCache ? ' - cached' : ''}
                    </small>
                    <p>{plain(reply.text)}</p>
                    {isSpeechSupported() && (
                      <SbIconButton
                        icon="ear"
                        label={tt('class.listenAgain')}
                        onClick={() => speak(plain(reply.text), { lang, rate: ui.readRate, mode })}
                      />
                    )}
                  </SbCard>
                )}
              </div>
            </div>
          )}
        </SbSheet>
      )}
    </div>
  )
}

// Shared lesson-completion summary. Uses the existing session answer log so every
// lesson and question count renders the same results layout.
function Summary({ incorrectAnswers, correctCount, total, lang = 'taglish' }) {
  const tt = makeT(lang)
  const incorrectCount = Math.max(0, total - correctCount)
  return (
    <>
      <SbCard as="section" tone="board" className="sb-class-results">
        <SbPlant stage={masteryStage(correctCount / Math.max(1, total)).stage} size={104} />
        <div>
          <h2>{tt('summary.done')}</h2>
          <p>{tt('summary.scoreLine', { correct: correctCount, total })}</p>
          <div>
            <SbTag tone="mint" icon="check">{tt('common.correct')}: {correctCount}</SbTag>
            <SbTag tone="cheek">{tt('common.wrong')}: {incorrectCount}</SbTag>
          </div>
        </div>
      </SbCard>

      {incorrectAnswers.length > 0 && <h3 className="sb-class-review">{tt('class.reviewMissed')}</h3>}
      {incorrectAnswers.map((answer, answerIndex) => (
        <SbCard as="article" key={answerIndex} className="sb-class-missed">
          <h4>{answer.q}</h4>
          <dl>
            <div className="is-wrong"><dt>{tt('common.yourAnswer')}</dt><dd>{answer.your ? localizeChoice(answer.your, lang) : '\u2014'}</dd></div>
            <div><dt>{tt('common.correctAnswer')}</dt><dd>{localizeChoice(answer.answer, lang)}</dd></div>
          </dl>
          {answer.solution && <p><strong>{tt('common.explanation')}:</strong> <RichText>{answer.solution}</RichText></p>}
        </SbCard>
      ))}
    </>
  )
}
