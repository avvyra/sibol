// Who is logged in on this device, and sharing their progress with the classroom laptop.
//
// The app always reads and writes the same saved progress (lib/mastery.js,
// lib/history.js). This file adds three things around it, only for a student with an
// account:
//   - a waiting list of answers, kept until the laptop confirms each one
//   - for each lesson, the time of its last change, so the newest update wins
//   - putting one student's progress away before the next one uses the device
// Learning never waits for the laptop: an answer is saved here first and shared later.

import { createStore } from 'idb-keyval'
import { askClassroom } from './classroom.js'
import { isReviewableAttempt } from './history.js'
import { recordAnswer } from './mastery.js'

const LOGIN = 'class:login' // { role, token, student | teacher, ended, at }
const SYNC = 'class:sync' // { queue, unsent: { lesson: time }, sharedAt, assignments }
const BOARD = 'class:dashboard' // what a teacher last loaded, for when the laptop is off
const AWAY = 'class:away:' // + student id, or 'device' for progress without an account
const DEVICE = 'device'

const NAME = 'gabay:studentName'
const GRADE = 'gabay:selectedGrade'
const HISTORY = 'gabay:history'
const STREAK = 'gabay:streak'
const LAST_DAY = 'gabay:lastAnswerDate'
const MODE = 'pref:mode'
const MASTERY = 'gabay:mastery:g'
const DUE = 'gabay:dueAt:g'

const HISTORY_CAP = 200 // as in lib/history.js
const DUE_AHEAD = 6 // a correct answer is due this many answers later (lib/mastery.js)
const TEACHER_LOGIN_MS = 12 * 3_600_000 // as on the laptop
// One request stays well below the 64 KB the laptop accepts.
const BATCH_ANSWERS = 50
const BATCH_BYTES = 40_000
const BATCH_LESSONS = 150
const TEXT_MAX = 500

// Everything that belongs to one learner. The language and sound belong to the device.
const isPersonal = (key) => String(key).startsWith('gabay:') || key === MODE || key === SYNC
const gradeOf = (ref) => Number(/^\d+/.exec(ref)?.[0])
const emptySync = () => ({ queue: [], unsent: {}, sharedAt: null, assignments: [] })

// crypto.randomUUID does not exist on http://, which is how a phone reaches the laptop.
function newId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

const store = createStore('keyval-store', 'keyval') // the one idb-keyval uses by default

// Reads the wanted keys, lets `change` replace, add or delete them, and writes the
// difference. One transaction: closing the app halfway leaves everything as it was.
// `change` must not wait for anything, and must replace values instead of editing them.
function editStorage(wanted, change) {
  return store('readwrite', (entries) => new Promise((resolve, reject) => {
    const before = {}
    const data = {}
    let result
    let failure
    entries.transaction.oncomplete = () => resolve(result)
    entries.transaction.onabort = () => reject(failure ?? entries.transaction.error)

    function finish() {
      try {
        result = change(data)
        for (const key of Object.keys(before)) if (!(key in data)) entries.delete(key)
        for (const key of Object.keys(data)) if (data[key] !== before[key]) entries.put(data[key], key)
      } catch (error) {
        failure = error
        entries.transaction.abort()
      }
    }
    function read(keys) {
      let left = keys.length
      if (!left) return finish()
      for (const key of keys) {
        entries.get(key).onsuccess = ({ target }) => {
          if (target.result !== undefined) before[key] = data[key] = target.result
          if (!--left) finish()
        }
      }
    }
    if (Array.isArray(wanted)) read(wanted)
    else entries.getAllKeys().onsuccess = ({ target }) => read(target.result.filter(wanted))
  }))
}

// ---- Changes to the saved data. Pure: `data` holds the keys and their values. ----

const text = (value) => String(value ?? '').slice(0, TEXT_MAX)

function answerFrom(entry) {
  return { id: entry.id, ref: entry.ref, correct: Boolean(entry.correct), question: text(entry.q), answer: text(entry.your), expected: text(entry.answer), at: entry.at }
}

const hasLearner = (data) => Boolean(data[NAME]) || Object.keys(data).some((key) => key.startsWith(MASTERY))

function putAway(data, owner) {
  const mine = Object.keys(data).filter(isPersonal)
  if (hasLearner(data)) data[AWAY + owner] = Object.fromEntries(mine.map((key) => [key, data[key]]))
  for (const key of mine) delete data[key]
}

function bringBack(data, owner) {
  const saved = data[AWAY + owner]
  if (!saved) return false
  Object.assign(data, saved)
  delete data[AWAY + owner]
  return true
}

// Lines up all progress on this device for a new account.
function lineUpEverything(data, time) {
  const sync = data[SYNC] ?? emptySync()
  const history = (data[HISTORY] ?? []).map((entry) => (entry.id ? entry : { ...entry, id: newId() }))
  const waiting = new Set(sync.queue.map(({ id }) => id))
  const old = history.filter((entry) => entry.ref && entry.at && !waiting.has(entry.id) && isReviewableAttempt(entry)).map(answerFrom).reverse()
  const unsent = {}
  for (const key of Object.keys(data)) {
    if (!key.startsWith(MASTERY)) continue
    for (const ref of Object.keys(data[key])) unsent[ref] = history.find((entry) => entry.ref === ref)?.at ?? time
  }
  if (data[HISTORY]) data[HISTORY] = history
  data[SYNC] = { ...emptySync(), queue: [...old, ...sync.queue], unsent }
}

function nextBatch(data, { time, restore }) {
  const { queue, unsent } = data[SYNC] ?? emptySync()
  const answers = []
  let bytes = 0
  for (const answer of queue.slice(0, BATCH_ANSWERS)) {
    bytes += new TextEncoder().encode(JSON.stringify(answer)).length
    if (bytes > BATCH_BYTES) break
    answers.push(answer)
  }
  const refs = Object.keys(unsent).slice(0, BATCH_LESSONS)
  const mastery = refs.flatMap((ref) => {
    const value = data[MASTERY + gradeOf(ref)]?.[ref]
    return value === undefined ? [] : [{ ref, value, due: data[DUE + gradeOf(ref)]?.[ref] ?? 0, updatedAt: unsent[ref] }]
  })
  return {
    sent: Object.fromEntries(refs.map((ref) => [ref, unsent[ref]])),
    body: {
      sentAt: time,
      answers,
      mastery,
      ...(data[LAST_DAY] ? { streak: { days: data[STREAK] ?? 0, lastDay: data[LAST_DAY] } } : {}),
      restore,
    },
  }
}

// The laptop has already compared what was sent with other devices, so its value counts,
// except for a lesson that was answered again while the request was on its way.
function mergeReply(data, { sent, reply, time }) {
  const sync = data[SYNC] ?? emptySync()
  const confirmed = new Set([...(reply.saved ?? []), ...(reply.rejected ?? [])])
  const unsent = Object.fromEntries(Object.entries(sync.unsent).filter(([ref, at]) => sent[ref] !== at))
  // An assignment the teacher ended is not in the reply anymore, and goes away here too.
  data[SYNC] = { queue: sync.queue.filter(({ id }) => !confirmed.has(id)), unsent, sharedAt: time, assignments: reply.assignments ?? [] }

  for (const { ref, value, due } of reply.mastery ?? []) {
    const grade = gradeOf(ref)
    if (ref in unsent || !grade) continue
    data[MASTERY + grade] = { ...data[MASTERY + grade], [ref]: value }
    const dues = data[DUE + grade] ?? {}
    data[DUE + grade] = { ...dues, [ref]: due, _tick: Math.max(dues._tick ?? 0, due - DUE_AHEAD) }
  }

  const { days, lastDay } = reply.streak ?? {}
  const newer = lastDay && (!data[LAST_DAY] || lastDay > data[LAST_DAY] || (lastDay === data[LAST_DAY] && days > (data[STREAK] ?? 0)))
  if (newer) Object.assign(data, { [STREAK]: days, [LAST_DAY]: lastDay })

  if (reply.answers) {
    const history = data[HISTORY] ?? []
    const known = new Set(history.map(({ id }) => id))
    // loadHistory() clears the mastery of lessons whose answers it cannot show, so
    // those answers may not get into the list.
    const missing = reply.answers
      .filter(({ id }) => !known.has(id))
      .map((a) => ({ id: a.id, ref: a.ref, q: a.question, your: a.answer, answer: a.expected, correct: a.correct, at: a.at }))
      .filter(isReviewableAttempt)
    if (missing.length) data[HISTORY] = [...history, ...missing].sort((a, b) => b.at - a.at).slice(0, HISTORY_CAP)
  }
}

// What the screens may know. Never the token.
function viewOf(login, sync) {
  if (!login) return null
  if (login.role === 'teacher') return { role: 'teacher', name: login.teacher.name }
  const { id, name, status, class: { grade, section, teacher } } = login.student
  return {
    role: 'student', id, name, status, grade, section, teacher,
    ended: Boolean(login.ended),
    sharedAt: sync?.sharedAt ?? null,
    waiting: sync?.queue.length ?? 0,
    // Not after the login ended: the teacher may have removed the student.
    assignments: login.ended ? [] : sync?.assignments ?? [],
  }
}

// The parts are replaceable so the tests can run several devices without a browser.
export function createClassSync({ edit = editStorage, ask = askClassroom, record = recordAnswer, now = Date.now, pause = (ms) => new Promise((done) => setTimeout(done, ms)) } = {}) {
  let login = null
  let account = null
  let sharing = null // the sharing that is going on: { token, again, done }
  let restoreNext = false
  let last = Promise.resolve()
  const listeners = new Set()

  // One change at a time. Saving an answer takes several steps (lib/mastery.js), and
  // merging or switching students may not happen between them. Never held while a
  // request is on its way.
  function inTurn(work) {
    const mine = last.then(work)
    last = mine.catch(() => {})
    return mine
  }

  async function change(wanted, work) {
    const [result, savedLogin, sync] = await edit(wanted, (data) => [work(data), data[LOGIN], data[SYNC]])
    login = savedLogin ?? null
    const next = viewOf(login, sync)
    if (JSON.stringify(next) !== JSON.stringify(account)) {
      account = next
      listeners.forEach((listener) => listener())
    }
    return result
  }

  const everything = (key) => isPersonal(key) || String(key).startsWith('class:')
  const isStudent = () => login?.role === 'student'
  // Changes the saved login, but only if it is still the one the request was sent with.
  const editLogin = (token, fields) => inTurn(() => change([LOGIN, SYNC], (data) => {
    if (data[LOGIN]?.token === token) data[LOGIN] = { ...data[LOGIN], ...fields(data[LOGIN]) }
  }))

  // Reads who is logged in, when the app opens.
  const open = () => inTurn(() => change([LOGIN, SYNC, BOARD], (data) => {
    if (data[LOGIN]?.role === 'teacher' && now() - data[LOGIN].at >= TEACHER_LOGIN_MS) delete data[LOGIN]
    if (data[LOGIN]?.role !== 'teacher') delete data[BOARD]
  }))

  // After every answer, from App.jsx. Without an account it only does what the app
  // always did.
  function saveAnswer(ref, correct, grade) {
    if (!isStudent()) return record(ref, correct, grade)
    return inTurn(async () => {
      const at = now()
      const result = await record(ref, correct, grade)
      const answer = { id: newId(), ref, correct, question: '', answer: '', expected: '', at }
      // The screens write the question itself to the review list at the same moment.
      const addText = (data) => {
        const history = data[HISTORY] ?? []
        const i = history.findIndex((entry) => !entry.id && entry.correct === correct && entry.at >= at - 3000)
        if (i < 0) return false
        const entry = { ...history[i], id: answer.id }
        data[HISTORY] = history.map((old, at) => (at === i ? entry : old))
        const sync = data[SYNC]
        data[SYNC] = { ...sync, queue: sync.queue.map((a) => (a.id === answer.id ? { ...answerFrom(entry), ref } : a)) }
        return true
      }
      let found = await change([LOGIN, SYNC, HISTORY], (data) => {
        const sync = data[SYNC] ?? emptySync()
        data[SYNC] = { ...sync, queue: [...sync.queue, answer], unsent: { ...sync.unsent, [ref]: at } }
        return addText(data)
      })
      for (let tries = 0; !found && tries < 3; tries++) {
        await pause(60)
        found = await change([LOGIN, SYNC, HISTORY], addText)
      }
      return result
    })
  }

  // Shares what is waiting and takes over what other devices shared. Never throws:
  // 'shared' | 'pending' | 'unreachable' | 'signed_out' | 'failed' | 'none' (no account).
  // `restore` also asks for the review list.
  function share({ restore = false } = {}) {
    if (!isStudent()) return Promise.resolve('none')
    if (login.ended) return Promise.resolve('signed_out')
    restoreNext ||= restore
    const { token } = login
    if (sharing?.token === token) {
      sharing.again = true
      return sharing.done
    }
    const run = { token, again: true }
    sharing = run
    run.done = shareAll(run)
    return run.done
  }

  async function shareAll(run) {
    const { token } = run
    const live = (key) => everything(key) && !key.startsWith(AWAY)
    try {
      while (run.again) {
        run.again = false
        const wantsRestore = restoreNext
        const batch = await inTurn(() => change(live, (data) => (
          data[LOGIN]?.token === token ? nextBatch(data, { time: now(), restore: wantsRestore }) : null
        )))
        if (!batch) return 'none' // logged out in the meantime
        const reply = await ask('sync', batch.body, token)
        const left = await inTurn(() => change(live, (data) => {
          if (data[LOGIN]?.token !== token) return null
          const before = data[SYNC]?.queue.length ?? 0
          mergeReply(data, { sent: batch.sent, reply, time: now() })
          const { student } = data[LOGIN]
          if (student.status !== 'approved') data[LOGIN] = { ...data[LOGIN], student: { ...student, status: 'approved' } }
          const { queue, unsent } = data[SYNC]
          // Only go on while something gets through, so this can never run forever.
          const moved = queue.length < before || Object.keys(batch.sent).length > 0
          return moved && (queue.length > 0 || Object.keys(unsent).length > 0)
        }))
        if (left === null) return 'none'
        if (wantsRestore) restoreNext = false
        if (left) run.again = true
      }
      return 'shared'
    } catch (error) {
      return await refusal(error, token)
    } finally {
      if (sharing === run) sharing = null
    }
  }

  async function refusal(error, token) {
    if (error?.code === 'pending') await editLogin(token, ({ student }) => ({ student: { ...student, status: 'pending' } }))
    if (error?.code === 'signed_out' || error?.code === 'not_allowed') {
      await editLogin(token, () => ({ ended: true }))
      return 'signed_out'
    }
    return ['pending', 'unreachable'].includes(error?.code) ? error.code : 'failed'
  }

  // Someone joined or logged in: `token` and `student` as the laptop sent them.
  // bring: this device's progress moves into the account. Otherwise it is put away, and
  // what this student did here before comes back.
  // Returns true when the learning mode still has to be chosen.
  async function startStudent({ token, student, bring = false }) {
    const askMode = await inTurn(() => change(everything, (data) => {
      const before = data[LOGIN]?.role === 'student' ? data[LOGIN].student.id : DEVICE
      let known = true
      if (before === student.id) {
        // The same student again, after their login ended: everything is still in place.
      } else if (bring) {
        known = hasLearner(data)
        lineUpEverything(data, now())
      } else {
        putAway(data, before)
        known = bringBack(data, student.id)
      }
      data[LOGIN] = { role: 'student', token, student }
      delete data[BOARD]
      data[NAME] = student.name
      data[GRADE] = student.class.grade
      return !known
    }))
    restoreNext = true
    return askMode
  }

  // Ends the login and puts this student's progress away, so the next one starts clean.
  // Shares first. When answers are left it stops and returns how many, until the learner
  // is `sure`. They stay on the device either way.
  async function logOut({ sure = false } = {}) {
    if (!isStudent()) return 0
    if (!sure) {
      await share()
      if (account?.waiting) return account.waiting
    }
    const { token, student } = login
    const ended = login.ended
    await inTurn(() => change(everything, (data) => {
      if (data[LOGIN]?.student?.id !== student.id) return
      putAway(data, student.id)
      delete data[LOGIN]
    }))
    if (!ended) ask('logout', {}, token).catch(() => {}) // the learner does not wait for it
    return 0
  }

  // "Continue without an account": the progress this device had before someone logged
  // in comes back. Returns whether there is a learner to go on with.
  const openDevice = () => inTurn(() => change(everything, (data) => {
    if (!data[LOGIN] && !hasLearner(data)) bringBack(data, DEVICE)
    return Boolean(data[NAME])
  }))

  // Asks whether the teacher has approved the student. Never throws, as share().
  async function checkApproval() {
    if (!isStudent()) return 'none'
    if (login.ended) return 'signed_out'
    const { token } = login
    try {
      const { student } = await ask('student/me', {}, token)
      await editLogin(token, () => ({ student }))
      return student.status === 'approved' ? share({ restore: true }) : 'pending'
    } catch (error) {
      return refusal(error, token)
    }
  }

  // How many lessons "Bring my progress with me" would move.
  const countLessons = () => inTurn(() => edit(isPersonal, (data) => (
    Object.keys(data).filter((key) => key.startsWith(MASTERY)).reduce((sum, key) => sum + Object.keys(data[key]).length, 0)
  )))

  // Teachers have no progress, so the learner's own stays where it is.
  const startTeacher = ({ token, teacher }) => inTurn(() => change([LOGIN, SYNC, BOARD], (data) => {
    data[LOGIN] = { role: 'teacher', token, teacher, at: now() }
    delete data[BOARD]
  }))
  const endTeacher = () => inTurn(() => change([LOGIN, SYNC, BOARD], (data) => {
    if (data[LOGIN]?.role === 'teacher') delete data[LOGIN]
    delete data[BOARD]
  }))
  // The names and numbers of the class stay on this device only while the teacher is
  // logged in: every way a login ends removes them.
  const loadBoard = () => inTurn(() => edit([BOARD], (data) => data[BOARD] ?? null))
  const saveBoard = (board) => {
    const token = login?.token
    return inTurn(() => change([LOGIN, SYNC, BOARD], (data) => {
      if (data[LOGIN]?.role === 'teacher' && data[LOGIN].token === token) data[BOARD] = board
    }))
  }
  async function askAsTeacher(route, body) {
    try {
      return await ask(route, body, login?.role === 'teacher' ? login.token : null)
    } catch (error) {
      if (error?.code === 'signed_out') await endTeacher()
      throw error
    }
  }
  async function logOutTeacher() {
    const token = login?.token
    await endTeacher()
    if (token) ask('logout', {}, token).catch(() => {})
  }

  return {
    account: () => account,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    open, saveAnswer, share, startStudent, logOut, openDevice, checkApproval, countLessons,
    startTeacher, askAsTeacher, logOutTeacher, loadBoard, saveBoard,
  }
}

export const classSync = createClassSync()
