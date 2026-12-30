import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join as joinPath } from 'node:path'
import { classroomHandler, createClassroom } from '../api/classroom.js'
import { openDb } from '../api/classroom-db.js'
import { askClassroom } from '../src/lib/classroom.js'
import { createClassSync } from '../src/lib/class-sync.js'

// The real classroom server with a temporary database, and devices with a storage in
// memory. Fictional learners only.

const KEY = 'ABC234'
const HOUR = 3_600_000
const LESSON = '4MG-Ia-1'
const LESSON_2 = '4MG-Ia-2'
const LESSON_3 = '4MG-Ib-1'

function classroom(t) {
  const dir = mkdtempSync(joinPath(tmpdir(), 'sibol-test-'))
  const db = openDb(joinPath(dir, 'classroom.db'))
  t.after(() => {
    db.close()
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  })
  const world = { time: Date.UTC(2027, 0, 11, 2), on: true, calls: [], beforeReply: null }
  const answer = createClassroom({ db, key: KEY, now: () => world.time })
  const handler = classroomHandler(async () => answer)

  // fetch() of a browser on the classroom Wi-Fi.
  async function fetchImpl(url, { method, headers, body }) {
    if (!world.on) throw new TypeError('Failed to fetch')
    world.calls.push(url.replace('/api/classroom/', ''))
    let code
    let sent
    await handler({
      method,
      url,
      headers: { host: 'hub', authorization: headers.Authorization },
      socket: { remoteAddress: `10.0.0.${world.calls.length}` },
      body,
    }, { setHeader() {}, status(value) { code = value; return this }, json(value) { sent = JSON.stringify(value) } })
    await world.beforeReply?.(url)
    return { ok: code === 200, json: async () => JSON.parse(sent) }
  }
  const ask = (route, body, token) => askClassroom(route, body, token, { fetchImpl })

  // clock: how far this device's clock is off.
  function device({ clock = 0, saved = {} } = {}) {
    const storage = new Map(Object.entries(structuredClone(saved)))
    const now = () => world.time + clock
    async function edit(wanted, change) {
      await null
      const keys = Array.isArray(wanted) ? wanted.filter((key) => storage.has(key)) : [...storage.keys()].filter(wanted)
      const data = Object.fromEntries(keys.map((key) => [key, structuredClone(storage.get(key))]))
      const result = change(data)
      for (const key of keys) if (!(key in data)) storage.delete(key)
      for (const key of Object.keys(data)) storage.set(key, structuredClone(data[key]))
      return structuredClone(result)
    }
    // What lib/mastery.js does, on this storage.
    async function record(ref, correct, grade) {
      await null
      const mastery = { ...storage.get(`gabay:mastery:g${grade}`) }
      const due = { ...storage.get(`gabay:dueAt:g${grade}`) }
      mastery[ref] = Math.max(0, Math.min(1, (mastery[ref] ?? 0) + (correct ? 0.1 : -0.1)))
      due._tick = (due._tick ?? 0) + 1
      due[ref] = due._tick + (correct ? 6 : 1)
      const today = new Date(now()).toISOString().slice(0, 10)
      if (storage.get('gabay:lastAnswerDate') !== today) storage.set('gabay:streak', (storage.get('gabay:streak') ?? 0) + 1)
      storage.set('gabay:lastAnswerDate', today)
      storage.set(`gabay:mastery:g${grade}`, mastery)
      storage.set(`gabay:dueAt:g${grade}`, due)
      return mastery[ref]
    }
    const sync = createClassSync({ edit, ask, record, now, pause: async () => {} })

    // An answer in a lesson: the screen writes the review list, App.jsx calls saveAnswer.
    let n = 0
    async function answerQuestion(ref, correct = true) {
      world.time += 1000
      const q = `What is ${(n += 1)} + 1?`
      storage.set('gabay:history', [{ ref, q, your: correct ? String(n + 1) : '0', answer: String(n + 1), correct, feedback: 'ok', at: now() }, ...(storage.get('gabay:history') ?? [])])
      await sync.saveAnswer(ref, correct, 4)
      return q
    }
    const mastery = () => Object.fromEntries(Object.entries(storage.get('gabay:mastery:g4') ?? {}).map(([ref, value]) => [ref, Math.round(value * 100)]))
    return { storage, sync, answerQuestion, mastery }
  }

  async function teacher() {
    const { token } = await ask('teacher/register', { name: 'Teacher Reyes', email: 'reyes@example.com', password: 'correct horse', key: KEY })
    const { class: own } = await ask('class/create', { grade: 4, section: 'Sampaguita' }, token)
    const as = (route, body) => ask(route, body, token)
    return {
      as,
      code: own.code,
      classId: own.id,
      approve: (studentId) => as('student/approve', { studentId, guardianAgreed: true }),
      seen: async (studentId) => {
        const { mastery, answerTimes, mistakes } = await as('class/student', { studentId })
        return { mastery: Object.fromEntries(mastery.map((m) => [m.ref, Math.round(m.value * 100)])), answers: answerTimes.length, mistakes }
      },
    }
  }

  async function join(on, owner, name, { bring = false, approve = true, pin = '1234' } = {}) {
    const reply = await ask('student/join', { code: owner.code, name, pin })
    const askMode = await on.sync.startStudent({ ...reply, bring })
    if (approve) await owner.approve(reply.student.id)
    return { id: reply.student.id, askMode }
  }
  async function login(on, owner, name, pin = '1234') {
    const reply = await ask('student/login', { code: owner.code, name, pin })
    return on.sync.startStudent(reply)
  }
  return { world, ask, device, teacher, join, login }
}

const DEVICE_PROGRESS = {
  'gabay:studentName': 'Ana',
  'gabay:selectedGrade': 4,
  'gabay:mastery:g4': { [LESSON]: 0.6, [LESSON_2]: 0.2 },
  'gabay:dueAt:g4': { _tick: 4, [LESSON]: 9, [LESSON_2]: 5 },
  'gabay:streak': 3,
  'gabay:lastAnswerDate': '2027-01-10',
  'gabay:history': [
    { ref: LESSON_2, q: 'What is 5 + 5?', your: '9', answer: '10', correct: false, feedback: 'x', at: Date.UTC(2027, 0, 10, 3) },
    { ref: LESSON, q: 'What is 2 + 2?', your: '4', answer: '4', correct: true, feedback: 'x', at: Date.UTC(2027, 0, 10, 2) },
  ],
  'pref:mode': 'kalma',
}

test('without an account nothing is sent and nothing extra is saved', async (t) => {
  const { world, device } = classroom(t)
  const phone = device({ saved: DEVICE_PROGRESS })
  await phone.sync.open()
  assert.equal(phone.sync.account(), null)
  await phone.answerQuestion(LESSON)
  assert.equal(await phone.sync.share({ restore: true }), 'none')
  assert.equal(await phone.sync.checkApproval(), 'none')
  assert.deepEqual(world.calls, [])
  assert.deepEqual([...phone.storage.keys()].filter((key) => key.startsWith('class:')), [])
  assert.ok(phone.storage.get('gabay:history').every((entry) => !('id' in entry)))
  assert.equal(phone.mastery()[LESSON], 70)
})

test('answers given while the laptop is off are kept, and shared when it is on', async (t) => {
  const { world, device, teacher, join } = classroom(t)
  const owner = await teacher()
  const phone = device()
  const { id } = await join(phone, owner, 'Ana Santos')

  world.on = false
  await phone.answerQuestion(LESSON)
  const wrong = await phone.answerQuestion(LESSON_2, false)
  assert.equal(await phone.sync.share(), 'unreachable')
  assert.equal(phone.sync.account().waiting, 2)
  assert.equal(phone.sync.account().sharedAt, null)
  assert.equal(phone.mastery()[LESSON], 10, 'learning goes on')

  world.on = true
  assert.equal(await phone.sync.share(), 'shared')
  assert.equal(phone.sync.account().waiting, 0)
  assert.equal(phone.sync.account().sharedAt, world.time)
  const seen = await owner.seen(id)
  assert.deepEqual([seen.mastery, seen.answers], [{ [LESSON]: 10, [LESSON_2]: 0 }, 2])
  assert.deepEqual(seen.mistakes.map((m) => [m.question, m.answer]), [[wrong, '0']], 'with the question itself')
})

test('a reply that got lost: sharing again saves every answer once', async (t) => {
  const { world, device, teacher, join } = classroom(t)
  const owner = await teacher()
  const phone = device()
  const { id } = await join(phone, owner, 'Ana')
  await phone.answerQuestion(LESSON)
  world.beforeReply = () => { throw new TypeError('connection lost') }
  assert.equal(await phone.sync.share(), 'unreachable')
  assert.equal((await phone.sync.account()).waiting, 1, 'not confirmed, so it stays')
  world.beforeReply = null
  assert.equal(await phone.sync.share(), 'shared')
  assert.equal(await phone.sync.share({ restore: true }), 'shared')
  assert.deepEqual([(await owner.seen(id)).answers, phone.storage.get('gabay:history').length], [1, 1])
})

test('an answer given during sharing is not lost and not overwritten', async (t) => {
  const { world, device, teacher, join } = classroom(t)
  const owner = await teacher()
  const phone = device()
  const { id } = await join(phone, owner, 'Ana')
  await phone.answerQuestion(LESSON)
  let once = true
  world.beforeReply = async (url) => {
    if (!once || !url.endsWith('/sync')) return
    once = false
    await phone.answerQuestion(LESSON)
  }
  await phone.sync.share()
  assert.deepEqual([phone.mastery()[LESSON], phone.sync.account().waiting], [20, 0])
  assert.deepEqual([(await owner.seen(id)).mastery[LESSON], (await owner.seen(id)).answers], [20, 2])
})

test('a long time offline: everything is shared in several parts', async (t) => {
  const { world, device, teacher, join } = classroom(t)
  const owner = await teacher()
  const phone = device()
  const { id } = await join(phone, owner, 'Ana')
  for (let i = 0; i < 130; i++) await phone.answerQuestion(i % 2 ? LESSON : LESSON_2)
  world.calls.length = 0
  assert.equal(await phone.sync.share(), 'shared')
  assert.equal(world.calls.length, 3)
  assert.equal((await owner.seen(id)).answers, 130)
  assert.equal(phone.sync.account().waiting, 0)
})

test('bring my progress: lessons, answers and streak move into the account', async (t) => {
  const { device, teacher, join } = classroom(t)
  const owner = await teacher()
  const phone = device({ saved: DEVICE_PROGRESS })
  assert.equal(await phone.sync.countLessons(), 2)
  const { id, askMode } = await join(phone, owner, 'Ana Santos', { bring: true })
  assert.equal(askMode, false, 'the learning mode was already chosen')
  assert.equal(phone.sync.account().waiting, 2)
  await phone.sync.share()
  const seen = await owner.seen(id)
  assert.deepEqual([seen.mastery, seen.answers, seen.mistakes.length], [{ [LESSON]: 60, [LESSON_2]: 20 }, 2, 1])
  assert.deepEqual(phone.mastery(), { [LESSON]: 60, [LESSON_2]: 20 })
  assert.equal(phone.storage.get('gabay:studentName'), 'Ana Santos')

  // It moved, so nothing is left for someone without an account.
  await phone.sync.logOut()
  assert.equal(await phone.sync.openDevice(), false)
  assert.deepEqual(phone.mastery(), {})
})

test('without "bring": the account starts empty and the old progress comes back later', async (t) => {
  const { device, teacher, join } = classroom(t)
  const owner = await teacher()
  const phone = device({ saved: DEVICE_PROGRESS })
  const { id, askMode } = await join(phone, owner, 'Ana Santos', { bring: false })
  assert.equal(askMode, true)
  assert.deepEqual(phone.mastery(), {})
  assert.equal(phone.storage.has('pref:mode'), false)
  await phone.answerQuestion(LESSON_3)
  await phone.sync.share()
  assert.deepEqual((await owner.seen(id)).mastery, { [LESSON_3]: 10 })

  await phone.sync.logOut()
  assert.equal(await phone.sync.openDevice(), true)
  const personal = Object.fromEntries([...phone.storage].filter(([key]) => !key.startsWith('class:')))
  assert.deepEqual(personal, DEVICE_PROGRESS, 'exactly as it was')
})

test('two students on one device never see or share each other\'s progress', async (t) => {
  const { world, device, teacher, join, login } = classroom(t)
  const owner = await teacher()
  const tablet = device()
  const ana = await join(tablet, owner, 'Ana')
  await tablet.answerQuestion(LESSON)
  await tablet.answerQuestion(LESSON)
  assert.equal(await tablet.sync.logOut(), 0)
  assert.equal(tablet.sync.account(), null)
  assert.deepEqual([...tablet.storage.keys()].filter((key) => key.startsWith('gabay:')), [], 'the device is clean')

  const ben = await join(tablet, owner, 'Ben')
  assert.equal(ben.askMode, true)
  assert.deepEqual([tablet.mastery(), tablet.storage.get('gabay:history')], [{}, undefined])
  world.on = false
  await tablet.answerQuestion(LESSON_2)
  assert.equal(await tablet.sync.logOut(), 1, 'says how many answers are not shared')
  assert.equal(tablet.sync.account().name, 'Ben', 'and waits until Ben is sure')
  assert.equal(await tablet.sync.logOut({ sure: true }), 0)

  world.on = true
  assert.equal(await login(tablet, owner, 'Ana'), false)
  assert.deepEqual(tablet.mastery(), { [LESSON]: 20 })
  await tablet.sync.share()
  assert.deepEqual((await owner.seen(ana.id)).mastery, { [LESSON]: 20 })
  assert.deepEqual((await owner.seen(ben.id)).mastery, {}, 'Ben\'s answer still waits on the device')
  await tablet.sync.logOut()

  await login(tablet, owner, 'Ben')
  assert.equal(tablet.sync.account().waiting, 1)
  await tablet.sync.share()
  assert.deepEqual((await owner.seen(ben.id)).mastery, { [LESSON_2]: 10 })
  assert.equal((await owner.seen(ana.id)).answers, 2)
})

test('logging out during a slow request cannot give the next student the reply', async (t) => {
  const { world, device, teacher, join } = classroom(t)
  const owner = await teacher()
  const tablet = device()
  await join(tablet, owner, 'Ana')
  await tablet.answerQuestion(LESSON)
  let ben
  world.beforeReply = async (url) => {
    if (!url.endsWith('/sync')) return
    world.beforeReply = null
    await tablet.sync.logOut({ sure: true })
    ben = await join(tablet, owner, 'Ben')
    await tablet.answerQuestion(LESSON_2)
    assert.equal(await tablet.sync.share(), 'shared', 'Ben does not wait for the request of Ana')
  }
  assert.equal(await tablet.sync.share(), 'none')
  assert.deepEqual(tablet.mastery(), { [LESSON_2]: 10 })
  assert.deepEqual((await owner.seen(ben.id)).mastery, { [LESSON_2]: 10 })
})

test('two devices for one student: the newest value of each lesson wins, on both', async (t) => {
  const { world, device, teacher, join, login } = classroom(t)
  const owner = await teacher()
  const phone = device({ clock: 9 * HOUR }) // its clock is wrong
  const tablet = device()
  const { id } = await join(phone, owner, 'Ana')
  await login(tablet, owner, 'Ana')
  for (const on of [phone, tablet]) await on.sync.share()

  world.on = false
  await phone.answerQuestion(LESSON) // older
  await phone.answerQuestion(LESSON_2)
  for (let i = 0; i < 3; i++) await tablet.answerQuestion(LESSON) // newer
  world.on = true
  await tablet.sync.share()
  await phone.sync.share({ restore: true })
  await tablet.sync.share({ restore: true })

  const expected = { [LESSON]: 30, [LESSON_2]: 10 }
  assert.deepEqual([phone.mastery(), tablet.mastery(), (await owner.seen(id)).mastery], [expected, expected, expected])
  for (const on of [phone, tablet]) assert.equal(on.storage.get('gabay:history').length, 5, 'the answers of both devices')
  assert.equal((await owner.seen(id)).answers, 5)
})

test('a new device gets lessons, due values, answers and streak back', async (t) => {
  const { device, teacher, join, login } = classroom(t)
  const owner = await teacher()
  const phone = device({ saved: DEVICE_PROGRESS })
  await join(phone, owner, 'Ana', { bring: true })
  await phone.sync.share()
  const tablet = device()
  assert.equal(await login(tablet, owner, 'ANA'), true, 'the learning mode is chosen for each device')
  await tablet.sync.share()
  assert.deepEqual(tablet.mastery(), phone.mastery())
  const due = tablet.storage.get('gabay:dueAt:g4')
  assert.deepEqual([due[LESSON], due[LESSON_2], due._tick], [9, 5, 3])
  assert.deepEqual([tablet.storage.get('gabay:streak'), tablet.storage.get('gabay:lastAnswerDate')], [3, '2027-01-10'])
  assert.deepEqual(tablet.storage.get('gabay:history').map((e) => [e.q, e.your, e.answer, e.correct]), [['What is 5 + 5?', '9', '10', false], ['What is 2 + 2?', '4', '4', true]])
})

test('logging out offline and in again keeps the answers and merges with the laptop', async (t) => {
  const { world, device, teacher, join, login } = classroom(t)
  const owner = await teacher()
  const phone = device()
  const tablet = device()
  const { id } = await join(phone, owner, 'Ana')
  await phone.answerQuestion(LESSON)
  await phone.sync.share()
  world.on = false
  await phone.answerQuestion(LESSON)
  assert.equal(await phone.sync.logOut(), 1)
  await phone.sync.logOut({ sure: true })

  world.on = true
  await login(tablet, owner, 'Ana')
  await tablet.answerQuestion(LESSON_2)
  await tablet.sync.share()

  assert.equal(await login(phone, owner, 'Ana'), false)
  assert.equal(await phone.sync.share(), 'shared')
  assert.deepEqual(phone.mastery(), { [LESSON]: 20, [LESSON_2]: 10 })
  assert.equal((await owner.seen(id)).answers, 3)
})

test('a waiting student keeps learning; approval shares everything', async (t) => {
  const { device, teacher, join } = classroom(t)
  const owner = await teacher()
  const phone = device()
  const { id } = await join(phone, owner, 'Ana', { approve: false })
  await phone.answerQuestion(LESSON)
  assert.equal(await phone.sync.share(), 'pending')
  assert.equal(await phone.sync.checkApproval(), 'pending')
  assert.deepEqual([phone.sync.account().status, phone.sync.account().waiting], ['pending', 1])
  await owner.approve(id)
  assert.equal(await phone.sync.checkApproval(), 'shared')
  assert.deepEqual([phone.sync.account().status, phone.sync.account().waiting], ['approved', 0])
  assert.equal((await owner.seen(id)).answers, 1)
})

test('a PIN reset ends the login, not the progress on the device', async (t) => {
  const { device, teacher, join, login } = classroom(t)
  const owner = await teacher()
  const phone = device()
  const { id } = await join(phone, owner, 'Ana')
  await phone.answerQuestion(LESSON)
  const { pin } = await owner.as('student/reset-pin', { studentId: id })
  assert.equal(await phone.sync.share(), 'signed_out')
  assert.equal(phone.sync.account().ended, true)
  await phone.answerQuestion(LESSON)
  assert.equal(phone.sync.account().waiting, 2)
  assert.equal(await login(phone, owner, 'Ana', pin), false)
  assert.deepEqual([phone.sync.account().ended, phone.sync.account().waiting], [false, 2])
  assert.equal(await phone.sync.share(), 'shared')
  assert.equal((await owner.seen(id)).answers, 2)
})

test('the login survives closing the app, and the screens never get the token', async (t) => {
  const { device, teacher, join } = classroom(t)
  const owner = await teacher()
  const phone = device()
  await join(phone, owner, 'Ana')
  await phone.answerQuestion(LESSON)
  const again = device({ saved: Object.fromEntries(phone.storage) })
  let told = 0
  again.sync.subscribe(() => (told += 1))
  await again.sync.open()
  assert.equal(told, 1)
  assert.deepEqual([again.sync.account().name, again.sync.account().waiting], ['Ana', 1])
  assert.ok(!JSON.stringify(again.sync.account()).includes(phone.storage.get('class:login').token))
  assert.equal(await again.sync.share(), 'shared')
})

test('a teacher login leaves the learner on the device alone and ends after 12 hours', async (t) => {
  const { world, ask, device } = classroom(t)
  const laptop = device({ saved: DEVICE_PROGRESS })
  await laptop.sync.startTeacher(await ask('teacher/register', { name: 'Teacher Reyes', email: 'reyes@example.com', password: 'correct horse', key: KEY }))
  assert.deepEqual(laptop.sync.account(), { role: 'teacher', name: 'Teacher Reyes' })
  assert.deepEqual((await laptop.sync.askAsTeacher('class/list')).classes, [])
  assert.equal(await laptop.sync.share(), 'none')
  assert.equal(laptop.mastery()[LESSON], 60)
  world.time += 12 * HOUR
  await assert.rejects(laptop.sync.askAsTeacher('class/list'), { code: 'signed_out' })
  assert.equal(laptop.sync.account(), null)
})

test('anything that is not the classroom laptop counts as not found', async () => {
  const answers = (ok, body) => async () => ({ ok, json: async () => JSON.parse(body) })
  const code = (fetchImpl) => askClassroom('status', {}, null, { fetchImpl }).then(() => 'ok', (error) => error.code)
  assert.equal(await code(answers(true, '{"ok":true}')), 'ok')
  assert.equal(await code(async () => { throw new TypeError('Failed to fetch') }), 'unreachable')
  assert.equal(await code(answers(true, '<!doctype html>')), 'unreachable')
  assert.equal(await code(answers(false, '{}')), 'unreachable')
  assert.equal(await code(answers(false, '{"error":"classroom_only"}')), 'unreachable')
  assert.equal(await code(answers(false, '{"error":"wrong_login"}')), 'wrong_login')
})

test('the saved dashboard goes with the login of the teacher', async (t) => {
  const { world, ask, device } = classroom(t)
  const { token, teacher } = await ask('teacher/register', { name: 'Teacher Reyes', email: 'reyes@example.com', password: 'correct horse', key: KEY })
  const tablet = device()
  const board = { classes: [], classId: null, boards: {} }

  await tablet.sync.saveBoard(board) // nobody is logged in
  assert.equal(await tablet.sync.loadBoard(), null)

  await tablet.sync.startTeacher({ token, teacher })
  await tablet.sync.saveBoard(board)
  await tablet.sync.open()
  assert.deepEqual(await tablet.sync.loadBoard(), board)

  await tablet.sync.logOutTeacher()
  assert.equal(await tablet.sync.loadBoard(), null)

  await tablet.sync.startTeacher({ token, teacher })
  await tablet.sync.saveBoard(board)
  world.time += 13 * HOUR // the login of a teacher lasts 12 hours
  await tablet.sync.open()
  assert.equal(tablet.sync.account(), null)
  assert.equal(await tablet.sync.loadBoard(), null)
})

test('an assignment reaches the student, stays without the laptop, and goes when it is ended', async (t) => {
  const { world, device, teacher, join, login } = classroom(t)
  const owner = await teacher()
  const phone = device()
  const ana = await join(phone, owner, 'Ana Santos')
  const refsOn = (on) => on.sync.account().assignments.map(({ ref }) => ref)
  const { id } = await owner.as('assignment/create', { classId: owner.classId, studentId: ana.id, ref: LESSON, due: '2027-01-15', note: 'You can do it!' })
  assert.deepEqual(refsOn(phone), [])

  await phone.sync.share()
  assert.deepEqual(phone.sync.account().assignments, [{ id, ref: LESSON, due: '2027-01-15', note: 'You can do it!', done: false }])

  world.on = false
  await phone.sync.open()
  await phone.sync.share()
  assert.deepEqual(refsOn(phone), [LESSON])
  world.on = true

  // Another student on the same phone does not see it.
  await phone.sync.logOut()
  await join(phone, owner, 'Ben Cruz')
  await phone.sync.share()
  assert.deepEqual(refsOn(phone), [])
  await phone.sync.logOut()
  await login(phone, owner, 'Ana Santos')
  assert.deepEqual(refsOn(phone), [LESSON])

  await owner.as('assignment/end', { id })
  assert.deepEqual(refsOn(phone), [LESSON])
  await phone.sync.share()
  assert.deepEqual(refsOn(phone), [])
})

test('answers on the phone finish an assignment for the teacher after sharing', async (t) => {
  const { world, device, teacher, join } = classroom(t)
  const owner = await teacher()
  const phone = device()
  const ana = await join(phone, owner, 'Ana Santos')
  await owner.as('assignment/create', { classId: owner.classId, studentId: ana.id, ref: LESSON })
  const finished = async () => (await owner.as('assignment/list', { classId: owner.classId })).assignments[0].finished

  world.on = false
  for (let i = 0; i < 7; i++) await phone.sync.saveAnswer(LESSON, true, 4)
  assert.equal(await phone.sync.share(), 'unreachable')
  world.on = true
  assert.equal(await finished(), 0)
  assert.equal(await phone.sync.share(), 'shared')
  assert.equal(await finished(), 1)
  assert.equal(phone.sync.account().assignments[0].done, true)
})
