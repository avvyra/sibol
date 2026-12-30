import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { get, set } from 'idb-keyval'
import { loadContentByGrade } from './lib/content.js'
import {
  loadDueForGrade,
  loadMasteryForGrade,
  clearMasteryForGrade,
  migrateMastery,
  pickNext,
} from './lib/mastery.js'
import { initVoices } from './lib/speech.js'
import { loadLang, saveLang, DEFAULT_LANG } from './lib/lang.js'
import { loadMode, saveMode } from './lib/mode-pref.js'
import { DEFAULT_MODE } from './lib/tutor-modes.js'
import { myAssignments } from './lib/assignments.js'
import { classSync } from './lib/class-sync.js'
import { screenAfterSplash } from './lib/onboarding-flow.js'
import { modeUi } from './lib/mode-ui.js'
import ModeTransition from './ui/ModeTransition.jsx'
import OfflineBanner, { useOfflineNotice } from './ui/OfflineBanner.jsx'
import { t } from './lib/i18n.js'
import Splash from './screens/Splash.jsx'
import Onboarding from './screens/Onboarding.jsx'
import Account from './screens/Account.jsx'
import { AcLost } from './screens/account-parts.jsx'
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
const NO_ASSIGNMENTS = []
const SHARE_MS = 30_000

const Classroom3D = lazy(() => import('./screens/Classroom3D.jsx'))
// Only teachers load the dashboard. When its file cannot be fetched because the laptop is
// off, the page about that opens in its place.
const loadDashboard = () => import('./screens/Dashboard.jsx').catch(() => ({ default: DashboardLost }))
const Dashboard = lazy(loadDashboard)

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
  const [accountPage, setAccountPage] = useState('role') // where the login pages start
  const [dashboardClass, setDashboardClass] = useState(null) // the class a teacher just made
  const account = useSyncExternalStore(classSync.subscribe, classSync.account) // who is logged in, or null
  const [assigned, setAssigned] = useState(NO_ASSIGNMENTS) // what the teacher gave, with the progress on this device
  const offlineNotice = useOfflineNotice(online)
  const savedRef = useRef(null) // promise: the saved name, grade, language and mode are in place
  const preparingRef = useRef(null) // the class being prepared, while the preparing screen shows
  const leaveGameRef = useRef(null) // set by Games while a game is in progress
  const gradeLoadRef = useRef(0)
  const lessons = lessonsState === 'ready' ? content : NO_LESSONS
  const next = pickNext(lessons, mastery, due)

  async function refreshLearning(nextGrade = grade) {
    const load = gradeLoadRef.current
    const [nextMastery, nextDue] = await Promise.all([
      loadMasteryForGrade(nextGrade),
      loadDueForGrade(nextGrade),
    ])
    if (load !== gradeLoadRef.current) return // another grade or student was opened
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

  // Puts the saved learner on the screens: when the app opens, and when another student
  // logs in on this device.
  async function readLearner() {
    const [savedMode, savedGrade, savedName] = await Promise.all([
      loadMode(),
      get('gabay:selectedGrade'),
      get('gabay:studentName'),
    ])
    // A learner onboarded before the scope narrowed to Grades 4-6 can still
    // have 1-3 stored; fall back rather than loading an empty catalog.
    const storedGrade = Number(savedGrade)
    const initialGrade = isSupportedGrade(storedGrade) ? storedGrade : DEFAULT_GRADE
    if (storedGrade !== initialGrade) await set('gabay:selectedGrade', initialGrade)
    setModeState(savedMode)
    setGrade(initialGrade)
    setStudentName(savedName ?? '')
    return initialGrade
  }

  async function switchLearner() {
    setActive(null)
    setCurrent(null)
    setMastery({})
    setDue({})
    const nextGrade = await readLearner()
    if (modeUi(await loadMode()).music) startBgm()
    else stopBgm()
    await openGrade(nextGrade)
  }

  useEffect(() => {
    initVoices()
    savedRef.current = (async () => {
      await migrateMastery()
      setLangState(await loadLang())
      await classSync.open().catch(() => {}) // the app works without it
      return readLearner()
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

  // Share when the app opens and when the connection returns, and show what came back.
  const studentId = account?.role === 'student' ? account.id : null
  useEffect(() => {
    if (studentId && online) classSync.share({ restore: true })
  }, [studentId, online])
  useEffect(() => {
    if (account?.sharedAt) refreshLearning().catch(() => {})
  }, [account?.sharedAt])

  // What the teacher assigns or ends shows up while Lessons is open, and when the app
  // comes back to the front.
  const onLessons = screen === 'home' || screen === 'start'
  useEffect(() => {
    if (!studentId || !online || !onLessons) return undefined
    const look = () => { if (!document.hidden) classSync.share() }
    look()
    const timer = setInterval(look, SHARE_MS)
    document.addEventListener('visibilitychange', look)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', look)
    }
  }, [studentId, online, onLessons])

  // Assignments are for the grade of the class, also while the student looks at another one.
  const assignments = account?.assignments ?? NO_ASSIGNMENTS
  useEffect(() => {
    if (!assignments.length) return setAssigned(NO_ASSIGNMENTS)
    let left = false
    Promise.all([loadContentByGrade(account.grade), loadMasteryForGrade(account.grade)])
      .then(([classLessons, scores]) => !left && setAssigned(myAssignments(assignments, classLessons, scores)))
      .catch(() => {}) // the other lessons still work
    return () => { left = true }
  }, [assignments, mastery])

  async function startAssigned({ lesson }) {
    if (account.grade !== grade) { // so the answers count for the right grade
      await set('gabay:selectedGrade', account.grade)
      await handleGradeChanged(account.grade)
    }
    goBrief(lesson)
  }
  const fromTeacher = assigned.length > 0 && account ? { teacher: account.teacher, list: assigned, onStart: startAssigned } : null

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
    await classSync.saveAnswer(ref, correct, grade)
    await refreshLearning(grade)
    classSync.share() // not awaited: learning never waits for the laptop
  }

  async function handleGradeChanged(nextGrade, destination = 'home') {
    setGrade(nextGrade)
    setActive(null)
    setCurrent(null)
    await openGrade(nextGrade)
    setScreen(destination)
  }

  async function handleProfileGradeChanged(nextGrade) {
    if (!studentId) await clearMasteryForGrade(grade) // an account keeps the progress of every grade
    await set('gabay:selectedGrade', nextGrade)
    await handleGradeChanged(nextGrade, 'progress')
  }

  function openAccount(page) {
    setAccountPage(page)
    setScreen('account')
  }

  function openDashboard(classId = null) {
    setDashboardClass(classId)
    setScreen('dashboard')
  }

  // The dashboard has no sound button, so it has no music either.
  useEffect(() => {
    if (screen !== 'dashboard') return undefined
    stopBgm()
    return () => { if (modeUi(mode).music) startBgm() }
  }, [screen])

  // "Continue without an account": the learner this device already had, or the setup.
  async function continueWithoutAccount() {
    const hasLearner = await classSync.openDevice()
    if (hasLearner) await switchLearner()
    setScreen(hasLearner ? 'home' : 'onboarding')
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
      {screen === 'classroom3d' ? renderScreen() : <div className="sb-app">{screen !== 'dashboard' && offlineBanner}{renderScreen()}</div>}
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
            if (classSync.account()?.role === 'teacher') return openDashboard()
            const next = screenAfterSplash(await get('gabay:studentName'))
            if (next === 'onboarding') openAccount('role')
            else setScreen(next)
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

    case 'account':
      return (
        <Account
          key={accountPage}
          lang={lang}
          start={accountPage}
          onBack={() => setScreen(['join', 'login', 'waiting'].includes(accountPage) ? 'progress' : 'splash')}
          onDashboard={openDashboard}
          onLearn={continueWithoutAccount}
          onSwitched={switchLearner}
          onStudent={(askMode) => setScreen(askMode ? 'choose-mode' : 'home')}
        />
      )

    case 'dashboard':
      return (
        <Suspense fallback={<div className="sb-page" />}>
          <Dashboard
            lang={lang}
            start={dashboardClass}
            online={online}
            onNewClass={() => openAccount('teacher-class')}
            onSignedOut={() => openAccount('teacher-login')}
            onLoggedOut={() => openAccount('role')}
          />
        </Suspense>
      )

    case 'choose-mode':
      return (
        <Onboarding
          lang={lang}
          account={{ name: studentName, grade }}
          onDone={({ mode: selectedMode }) => {
            saveMode(selectedMode)
            changeMode(selectedMode)
            setScreen('home')
          }}
        />
      )

    case 'home':
    case 'start':
      return withNav('lessons', (
        <Lessons
          fromTeacher={fromTeacher}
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

    case 'brief': {
      const briefAssigned = assigned.find(({ ref }) => ref === active.ref)
      return withNav(briefOrigin === 'topics' && topicMode === 'practice' ? 'practice' : 'lessons', (
        <LessonBrief
          fromTeacher={briefAssigned && account ? { teacher: account.teacher, one: briefAssigned } : null}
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
    }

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
          account={account?.role === 'student' ? account : null}
          onAccount={openAccount}
          onLoggedOut={async () => {
            await switchLearner()
            openAccount('role')
          }}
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
          fromTeacher={fromTeacher}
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

function DashboardLost({ lang, onLoggedOut }) {
  return <AcLost teacher tt={(key, vars) => t(key, lang, vars)} onRetry={() => window.location.reload()} onBack={onLoggedOut} />
}
