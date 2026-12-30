import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { get, set } from 'idb-keyval'
import { loadContentByGrade } from './lib/content.js'
import {
  loadDueForGrade,
  loadMasteryForGrade,
  clearMasteryForGrade,
  migrateMastery,
  pickNext,
  recordAnswer,
} from './lib/mastery.js'
import { initVoices } from './lib/speech.js'
import { loadLang, saveLang, DEFAULT_LANG } from './lib/lang.js'
import { loadMode, saveMode } from './lib/mode-pref.js'
import { DEFAULT_MODE } from './lib/tutor-modes.js'
import { screenAfterSplash } from './lib/onboarding-flow.js'
import { modeUi } from './lib/mode-ui.js'
import ModeTransition from './ui/ModeTransition.jsx'
import OfflineBanner, { useOfflineNotice } from './ui/OfflineBanner.jsx'
import { t } from './lib/i18n.js'
import Splash from './screens/Splash.jsx'
import Onboarding from './screens/Onboarding.jsx'
import Lessons from './screens/Lessons.jsx'
import TopicPicker from './screens/TopicPicker.jsx'
import LessonBrief from './screens/LessonBrief.jsx'
import Classroom from './screens/Classroom.jsx'
import Progress from './screens/Progress.jsx'
import Games from './screens/Games.jsx'
import Generating from './screens/Generating.jsx'
import BottomNav from './ui/BottomNav.jsx'
import SoundToggle from './ui/SoundToggle.jsx'
import { loadSoundPrefs, pauseBgm, primeAudio, resumeBgm, startBgm, stopBgm } from './lib/sound.js'
import { startQuestionSession } from './screens/question-prep.js'
import { DEFAULT_GRADE, isSupportedGrade } from './lib/grades.js'
import { apiUrl } from './lib/api-base.js'

const NO_LESSONS = []

const Classroom3D = lazy(() => import('./screens/Classroom3D.jsx'))

export default function App() {
  const [screen, setScreen] = useState('splash')
  const [mastery, setMastery] = useState({})
  const [due, setDue] = useState({})
  const [grade, setGrade] = useState(6)
  const [studentName, setStudentName] = useState('')
  const [active, setActive] = useState(null)
  const [current, setCurrent] = useState(null)
  const [topicMode, setTopicMode] = useState('browse')
  const [briefOrigin, setBriefOrigin] = useState('start') // the screen that opened the lesson brief
  const [online, setOnline] = useState(navigator.onLine)
  const [lang, setLangState] = useState(DEFAULT_LANG)
  const [mode, setModeState] = useState(DEFAULT_MODE)
  const [modeSwitch, setModeSwitch] = useState(null) // { to, id } while the switch cover shows
  const [questionSession, setQuestionSession] = useState(null)
  const [content, setContent] = useState([])
  const [lessonsState, setLessonsState] = useState('loading') // 'loading' | 'ready' | 'error'
  const [briefRead, setBriefRead] = useState(false) // both parts read, so a failed or cancelled start keeps them open
  const [startError, setStartError] = useState(null) // the class that did not open: '2d' | '3d'
  const offlineNotice = useOfflineNotice(online)
  const savedRef = useRef(null) // promise: the saved name, grade, language and mode are in place
  const preparingRef = useRef(null) // the class being prepared, while the preparing screen shows
  const leaveGameRef = useRef(null) // set by Games while a game is in progress
  const gradeLoadRef = useRef(0)
  const lessons = lessonsState === 'ready' ? content : NO_LESSONS
  const next = pickNext(lessons, mastery, due)

  async function refreshLearning(nextGrade = grade) {
    const [nextMastery, nextDue] = await Promise.all([
      loadMasteryForGrade(nextGrade),
      loadDueForGrade(nextGrade),
    ])
    setMastery(nextMastery)
    setDue(nextDue)
  }

  // Opens a grade's lessons with its progress. Only the newest call counts, so a slow
  // first load cannot replace the grade that was picked after it.
  async function openGrade(nextGrade) {
    const load = ++gradeLoadRef.current
    setLessonsState('loading')
    const [nextContent, progressOpened] = await Promise.all([
      loadContentByGrade(nextGrade).catch(() => null),
      refreshLearning(nextGrade).then(() => true, () => false),
    ])
    if (load !== gradeLoadRef.current) return
    setContent(nextContent ?? NO_LESSONS)
    setLessonsState(nextContent && progressOpened ? 'ready' : 'error')
  }

  useEffect(() => {
    initVoices()
    savedRef.current = (async () => {
      await migrateMastery()
      const [savedLang, savedMode, savedGrade, savedName] = await Promise.all([
        loadLang(),
        loadMode(),
        get('gabay:selectedGrade'),
        get('gabay:studentName'),
      ])
      // A learner onboarded before the scope narrowed to Grades 4-6 can still
      // have 1-3 stored; fall back rather than loading an empty catalog.
      const storedGrade = Number(savedGrade)
      const initialGrade = isSupportedGrade(storedGrade) ? storedGrade : DEFAULT_GRADE
      if (storedGrade !== initialGrade) await set('gabay:selectedGrade', initialGrade)
      setLangState(savedLang)
      setModeState(savedMode)
      setGrade(initialGrade)
      setStudentName(savedName ?? '')
      return initialGrade
    })()
    savedRef.current.then(openGrade).catch(() => setLessonsState('error'))
    loadSoundPrefs()
  }, [])

  useEffect(() => {
    const onVis = () => (document.hidden ? pauseBgm() : resumeBgm())
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  useEffect(() => {
    let cancelled = false
    // navigator.onLine and the online/offline events only reflect the OS-level
    // network state — DevTools' Network throttling "Offline" preset blocks
    // requests without flipping either, so poll a no-op endpoint to catch that.
    async function probe() {
      try {
        const res = await fetch(apiUrl('/api/ping'), { cache: 'no-store', signal: AbortSignal.timeout(4000) })
        if (!cancelled) setOnline(res.ok)
      } catch {
        if (!cancelled) setOnline(false)
      }
    }
    const off = () => setOnline(false)
    window.addEventListener('online', probe)
    window.addEventListener('offline', off)
    probe()
    const interval = setInterval(probe, 8000)
    return () => {
      cancelled = true
      clearInterval(interval)
      window.removeEventListener('online', probe)
      window.removeEventListener('offline', off)
    }
  }, [])

  function changeLang(nextLang) {
    setLangState(nextLang)
    saveLang(nextLang)
  }

  function applyMode(nextMode) {
    setModeState(nextMode)
    saveMode(nextMode)
    // Kalma is music-free; switching in or out takes effect right away.
    if (screen === 'splash') return
    if (modeUi(nextMode).music) startBgm()
    else stopBgm()
  }

  // Switching mode shows a full-page cover; the new look is applied under it.
  function changeMode(nextMode) {
    if (nextMode === mode && !modeSwitch) return
    setModeSwitch({ to: nextMode, id: Date.now() })
  }

  function navTo(key) {
    if (leaveGameRef.current && key !== 'games') leaveGameRef.current(() => openTab(key))
    else openTab(key)
  }

  function openTab(key) {
    if (key === 'lessons') setScreen('start')
    else if (key === 'practice') {
      setTopicMode('practice')
      setScreen('topics')
    } else if (key === 'games') setScreen('games')
    else if (key === 'profile') setScreen('progress')
  }

  // One hook for every screen: src/styles/modes.css keys off <html data-mode>.
  useEffect(() => {
    document.documentElement.dataset.mode = mode
  }, [mode])

  function withNav(activeKey, node) {
    return (
      <>
        {node}
        <BottomNav active={activeKey} onNav={navTo} lang={lang} />
      </>
    )
  }

  function openBrowse() {
    setTopicMode('browse')
    setScreen('topics')
  }

  function goBrief(competency) {
    if (!competency) return
    setActive(competency)
    setCurrent(competency)
    setBriefRead(false)
    setStartError(null)
    setBriefOrigin(screen)
    setScreen('brief')
  }

  async function enterClassroom(kind) {
    if (!active || preparingRef.current) return
    setBriefRead(true)
    setStartError(null)
    setScreen('generating')
    const preparing = startQuestionSession({
      grade,
      mode: 'quiz',
      scope: { key: `lesson:${active.ref}`, refs: [active.ref] },
      count: 5,
      language: lang,
      mastery,
      connectivity: online,
      competencies: content,
    })
    preparingRef.current = preparing
    try {
      const session = await preparing.ready
      if (!session) return // cancelled
      setQuestionSession(session)
      setScreen(kind === '3d' ? 'classroom3d' : 'classroom')
    } catch {
      setStartError(kind)
      setScreen('brief')
    } finally {
      if (preparingRef.current === preparing) preparingRef.current = null
    }
  }

  function cancelClassroom() {
    preparingRef.current?.cancel()
    preparingRef.current = null
    setScreen('brief')
  }

  async function handleAnswered(ref, correct) {
    await recordAnswer(ref, correct, grade)
    await refreshLearning(grade)
  }

  async function handleGradeChanged(nextGrade, destination = 'home') {
    setGrade(nextGrade)
    setActive(null)
    setCurrent(null)
    await openGrade(nextGrade)
    setScreen(destination)
  }

  async function handleProfileGradeChanged(nextGrade) {
    await clearMasteryForGrade(grade)
    await set('gabay:selectedGrade', nextGrade)
    await handleGradeChanged(nextGrade, 'progress')
  }

  const modeCover = modeSwitch && (
    <ModeTransition
      key={modeSwitch.id}
      to={modeSwitch.to}
      lang={lang}
      tt={(key, vars) => t(key, lang, vars)}
      onApply={() => applyMode(modeSwitch.to)}
      onDone={() => setModeSwitch(null)}
    />
  )

  // The sound button of the top bars. Calm has no music, so no button.
  const soundButton = modeUi(mode).music ? <SoundToggle lang={lang} /> : null

  const offlineBanner = <OfflineBanner state={offlineNotice} over3d={screen === 'classroom3d'} tt={(key, vars) => t(key, lang, vars)} />

  // The redesign lives inside .sb-app. The 3D class and its loading message stay
  // outside it, so none of the new styles can reach them (design-reference/RULES.md).
  return (
    <>
      {screen === 'classroom3d' ? renderScreen() : <div className="sb-app">{offlineBanner}{renderScreen()}</div>}
      {screen === 'classroom3d' && offlineBanner}
      {modeCover}
    </>
  )

  function renderScreen() {
  switch (screen) {
    case 'splash':
      return (
        <Splash
          lang={lang}
          onStart={async () => {
            primeAudio()
            if (modeUi(mode).music) startBgm()
            await savedRef.current.catch(() => {}) // never the default grade for a moment
            const name = await get('gabay:studentName')
            setScreen(screenAfterSplash(name))
          }}
        />
      )

    case 'onboarding':
      return (
        <Onboarding
          lang={lang}
          onDone={({ name, grade: selectedGrade, mode: selectedMode }) => {
            setStudentName(name)
            changeMode(selectedMode ?? DEFAULT_MODE)
            setGrade(selectedGrade)
            setScreen('home') // at once: Lessons shows that the lessons are loading
            openGrade(selectedGrade)
          }}
        />
      )

    case 'home':
    case 'start':
      return withNav('lessons', (
        <Lessons
          lang={lang}
          competencies={lessons}
          lessonsState={lessonsState}
          mastery={mastery}
          next={next}
          studentName={studentName}
          grade={grade}
          online={online}
          onPick={goBrief}
          soundButton={soundButton}
        />
      ))

    case 'topics':
      return withNav(topicMode === 'practice' ? 'practice' : 'lessons', (
        <TopicPicker
          key={topicMode}
          online={online}
          lang={lang}
          competencies={lessons}
          mastery={mastery}
          due={due}
          mode={topicMode}
          lessonsState={lessonsState}
          onBrowse={openBrowse}
          onPick={goBrief}
          onBack={() => setScreen('start')}
          soundButton={soundButton}
        />
      ))

    case 'brief':
      return withNav(briefOrigin === 'topics' && topicMode === 'practice' ? 'practice' : 'lessons', (
        <LessonBrief
          online={online}
          lang={lang}
          competency={active}
          score={mastery[active.ref] ?? 0}
          answered={Object.prototype.hasOwnProperty.call(mastery, active.ref)}
          read={briefRead}
          startError={startError}
          onEnter={() => enterClassroom('2d')}
          onEnter3D={() => enterClassroom('3d')}
          onBack={() => setScreen(briefOrigin)}
          soundButton={soundButton}
        />
      ))

    case 'classroom':
      return (
        <Classroom
          competency={active}
          questions={questionSession?.questions}
          questionSource={questionSession?.source}
          score={mastery[active.ref] ?? 0}
          answered={Object.prototype.hasOwnProperty.call(mastery, active.ref)}
          online={online}
          lang={lang}
          mode={mode}
          onLang={changeLang}
          onAnswered={handleAnswered}
          onExit={() => setScreen('progress')}
        />
      )

    case 'classroom3d':
      return (
        <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-[var(--gb-secondary-dark)] font-display text-xl text-cream">{t('3d.preparing', lang)}</div>}>
          <Classroom3D
            competency={active}
            questions={questionSession?.questions}
            questionSource={questionSession?.source}
            score={mastery[active.ref] ?? 0}
            online={online}
            lang={lang}
            mode={mode}
            onAnswered={handleAnswered}
            onExit={() => setScreen('progress')}
            onFallback2D={() => setScreen('classroom')}
          />
        </Suspense>
      )

    case 'generating':
      return <Generating lang={lang} onCancel={cancelClassroom} />

    case 'progress':
      return withNav('profile', (
        <Progress
          online={online}
          lang={lang}
          competencies={lessons}
          lessonsState={lessonsState}
          mastery={mastery}
          grade={grade}
          studentName={studentName}
          onChangeGrade={handleProfileGradeChanged}
          onLang={changeLang}
          mode={mode}
          onMode={changeMode}
          soundButton={soundButton}
        />
      ))

    case 'games':
      return withNav('games', (
        <Games online={online} grade={grade} competencies={lessons} lessonsState={lessonsState} mastery={mastery} lang={lang} mode={mode} onAnswered={handleAnswered} leaveRef={leaveGameRef} soundButton={soundButton} />
      ))

    default:
      return withNav('lessons', (
        <Lessons
          lang={lang}
          competencies={lessons}
          lessonsState={lessonsState}
          mastery={mastery}
          next={next}
          studentName={studentName}
          grade={grade}
          online={online}
          onPick={goBrief}
          soundButton={soundButton}
        />
      ))
  }
  }
}
