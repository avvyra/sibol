import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile, spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { classroomHandler, createClassroom } from '../api/classroom.js'
import { dataDir, isInsideProject, newCode, openDb, teacherKey } from '../api/classroom-db.js'

const run = promisify(execFile)
const ROOT = resolve(import.meta.dirname, '..')
const KEY = 'ABC234'
const DAY = 86_400_000
const PASSWORD = 'correct horse'
const LESSON = '4MG-Ia-1'
const LESSON_2 = '4MG-Ia-2'

// A folder that is removed after the test. `closing` runs first: Windows does not
// remove a file that is still open.
function tempDir(t) {
  const dir = mkdtempSync(join(tmpdir(), 'sibol-test-'))
  const closing = []
  t.after(async () => {
    for (const close of closing) await close()
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  })
  return { dir, closing }
}

// A classroom with an empty database and a clock the test can move.
function classroom(t) {
  const { dir, closing } = tempDir(t)
  const file = join(dir, 'classroom.db')
  const db = openDb(file)
  closing.push(() => db.close())
  const clock = { time: Date.UTC(2027, 0, 11, 2) }
  const handler = classroomHandler(async () => answer)
  const answer = createClassroom({ db, key: KEY, now: () => clock.time })
  let device = 0

  async function call(route, body = {}, { token, headers = {}, method = 'POST', ip } = {}) {
    const res = {
      headers: {},
      setHeader(name, value) { this.headers[name] = value },
      status(code) { this.code = code; return this },
      json(value) { this.text = JSON.stringify(value) },
    }
    await handler({
      method,
      url: `/api/classroom/${route}`,
      headers: { host: '192.168.1.5:8787', ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
      socket: { remoteAddress: ip ?? `10.0.0.${(device += 1)}` }, // a new device, unless the test is about limits
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }, res)
    return { code: res.code, text: res.text, ...JSON.parse(res.text) }
  }

  async function teacher(name = 'Teacher Reyes', email = 'reyes@example.com') {
    const { token } = await call('teacher/register', { name, email, password: PASSWORD, key: KEY })
    const made = await call('class/create', { grade: 4, section: 'Sampaguita' }, { token })
    return { token, classId: made.class.id, code: made.class.code }
  }
  async function student(owner, name, { approve = true, pin = '1234' } = {}) {
    const joined = await call('student/join', { code: owner.code, name, pin })
    if (approve) await call('student/approve', { studentId: joined.student.id, guardianAgreed: true }, { token: owner.token })
    return { token: joined.token, id: joined.student.id }
  }
  return { db, file, clock, call, teacher, student }
}

const answerOf = (id, extra = {}) => ({ id, ref: LESSON, correct: true, question: 'What is 2 + 2?', answer: '4', expected: '4', ...extra })
const refused = (result, code, error) => assert.deepEqual([result.code, result.error], [code, error])

// ---- Teachers ----

test('a teacher registers with the key, logs in, logs out', async (t) => {
  const { call } = classroom(t)
  const form = { name: '  Teacher   Reyes ', email: 'Reyes@Example.com', password: PASSWORD, key: 'abc234' }
  const made = await call('teacher/register', form)
  assert.equal(made.code, 200)
  assert.equal(made.teacher.name, 'Teacher Reyes')

  refused(await call('teacher/register', form), 409, 'email_taken')
  const login = await call('teacher/login', { email: 'REYES@example.com', password: PASSWORD })
  assert.equal(login.code, 200)
  assert.notEqual(login.token, made.token)

  assert.equal((await call('logout', {}, { token: login.token })).ok, true)
  refused(await call('class/list', {}, { token: login.token }), 401, 'signed_out')
  assert.equal((await call('class/list', {}, { token: made.token })).code, 200, 'the other device stays logged in')
})

test('a teacher account needs the right key, and five wrong keys mean a wait', async (t) => {
  const { call, clock } = classroom(t)
  const form = { name: 'Not A Teacher', email: 'x@example.com', password: PASSWORD }
  const ip = '10.9.9.9'
  for (let i = 0; i < 5; i++) refused(await call('teacher/register', { ...form, key: 'WRONG2' }, { ip }), 401, 'wrong_key')
  refused(await call('teacher/register', { ...form, key: KEY }, { ip }), 429, 'wait')
  clock.time += 5 * 60_000
  assert.equal((await call('teacher/register', { ...form, key: KEY }, { ip })).code, 200)
})

test('register refuses bad forms', async (t) => {
  const { call } = classroom(t)
  const good = { name: 'A', email: 'a@example.com', password: PASSWORD, key: KEY }
  for (const [field, value] of [['name', '   '], ['name', 'x'.repeat(61)], ['name', { a: 1 }], ['email', 'no-at-sign'], ['email', null], ['password', 'short'], ['password', ['x']]]) {
    const result = await call('teacher/register', { ...good, [field]: value })
    assert.deepEqual([result.code, result.error, result.field], [400, 'invalid', field])
  }
})

test('a teacher login ends after 12 hours, a student login after 30 days', async (t) => {
  const { call, clock, teacher, student } = classroom(t)
  const owner = await teacher()
  const ana = await student(owner, 'Ana')
  clock.time += DAY / 2 - 1
  assert.equal((await call('class/list', {}, { token: owner.token })).code, 200)
  clock.time += 1
  refused(await call('class/list', {}, { token: owner.token }), 401, 'signed_out')
  clock.time += 29.5 * DAY - 1
  assert.equal((await call('student/me', {}, { token: ana.token })).code, 200)
  clock.time += 1
  refused(await call('student/me', {}, { token: ana.token }), 401, 'signed_out')
})

// ---- Classes ----

test('a teacher makes classes, lists them and changes a code', async (t) => {
  const { call, teacher } = classroom(t)
  const owner = await teacher()
  assert.match(owner.code, /^[A-HJKMNP-Z2-9]{6}$/)
  await call('class/create', { grade: 6, section: 'Rosal' }, { token: owner.token })
  const list = await call('class/list', {}, { token: owner.token })
  assert.deepEqual(list.classes.map((c) => [c.grade, c.section]), [[4, 'Sampaguita'], [6, 'Rosal']])

  const { code } = await call('class/new-code', { classId: owner.classId }, { token: owner.token })
  assert.notEqual(code, owner.code)
  refused(await call('student/join', { code: owner.code, name: 'Ana', pin: '1234' }), 404, 'wrong_code')
  assert.equal((await call('student/join', { code: code.toLowerCase(), name: 'Ana', pin: '1234' })).code, 200)

  for (const grade of [3, 7, '4', null]) refused(await call('class/create', { grade, section: 'A' }, { token: owner.token }), 400, 'invalid')
  refused(await call('class/create', { grade: 4, section: '' }, { token: owner.token }), 400, 'invalid')
})

test('codes never use characters that look alike', () => {
  for (let i = 0; i < 2000; i++) assert.match(newCode(), /^[A-HJKMNP-Z2-9]{6}$/)
})

// ---- Joining and approval ----

test('a new student waits; nothing is saved or shown before the teacher approves', async (t) => {
  const { call, teacher, student } = classroom(t)
  const owner = await teacher()
  const ana = await student(owner, 'Ana Santos', { approve: false })
  const as = { token: owner.token }

  const me = await call('student/me', {}, { token: ana.token })
  assert.equal(me.student.status, 'pending')
  assert.deepEqual([me.student.class.grade, me.student.class.section, me.student.class.teacher], [4, 'Sampaguita', 'Teacher Reyes'])
  refused(await call('sync', { answers: [answerOf('answer-0001', { at: 1 })] }, { token: ana.token }), 403, 'pending')

  let overview = await call('class/overview', { classId: owner.classId }, as)
  assert.deepEqual(overview.pending, [{ id: ana.id, name: 'Ana Santos' }])
  assert.deepEqual(overview.students, [])
  refused(await call('class/student', { studentId: ana.id }, as), 409, 'pending')
  refused(await call('assignment/create', { classId: owner.classId, studentId: ana.id, ref: LESSON }, as), 404, 'not_found')

  for (const guardianAgreed of [undefined, false, 'true', 1]) refused(await call('student/approve', { studentId: ana.id, guardianAgreed }, as), 400, 'guardian_required')
  assert.equal((await call('student/me', {}, { token: ana.token })).student.status, 'pending')

  assert.equal((await call('student/approve', { studentId: ana.id, guardianAgreed: true }, as)).ok, true)
  assert.equal((await call('student/me', {}, { token: ana.token })).student.status, 'approved')
  overview = await call('class/overview', { classId: owner.classId }, as)
  assert.deepEqual([overview.pending.length, overview.students.length], [0, 1])
})

test('the approval keeps its first date and the teacher', async (t) => {
  const { call, clock, db, teacher, student } = classroom(t)
  const owner = await teacher()
  const ana = await student(owner, 'Ana')
  const approved = clock.time
  clock.time += DAY / 4
  await call('student/approve', { studentId: ana.id, guardianAgreed: true }, { token: owner.token })
  const row = db.studentByName(owner.classId, 'ana')
  assert.equal(row.approved_at, approved)
  assert.equal(row.approved_by, db.teacherByEmail('reyes@example.com').id)
})

test('declining removes the request; an approved student cannot be declined', async (t) => {
  const { call, teacher, student } = classroom(t)
  const owner = await teacher()
  const ana = await student(owner, 'Ana', { approve: false })
  const ben = await student(owner, 'Ben')
  await call('student/decline', { studentId: ana.id }, { token: owner.token })
  refused(await call('student/me', {}, { token: ana.token }), 401, 'signed_out')
  refused(await call('student/decline', { studentId: ben.id }, { token: owner.token }), 409, 'already_approved')
  assert.equal((await call('student/join', { code: owner.code, name: 'Ana', pin: '1234' })).code, 200, 'they can ask again')
})

test('names are unique in a class, ignoring capitals and extra spaces', async (t) => {
  const { call, teacher, student } = classroom(t)
  const owner = await teacher()
  const other = await teacher('Teacher Cruz', 'cruz@example.com')
  await student(owner, 'José  Ñito')
  refused(await call('student/join', { code: owner.code, name: ' JOSÉ ñito ', pin: '9999' }), 409, 'name_taken')
  assert.equal((await call('student/join', { code: other.code, name: 'José Ñito', pin: '9999' })).code, 200)
  // Two devices at the same moment: one of them wins.
  const both = await Promise.all([1, 2].map(() => call('student/join', { code: owner.code, name: 'Ana', pin: '1234' })))
  assert.deepEqual(both.map((r) => r.code).sort(), [200, 409])
})

test('a PIN is exactly four digits', async (t) => {
  const { call, teacher } = classroom(t)
  const owner = await teacher()
  for (const pin of ['123', '12345', 'abcd', 1234, null, '12 4', '1234\n']) refused(await call('student/join', { code: owner.code, name: 'Ana', pin }), 400, 'invalid')
})

// ---- Wrong PINs and the wait ----

test('five wrong PINs mean a wait of five minutes, also for the right PIN', async (t) => {
  const { call, clock, teacher, student } = classroom(t)
  const owner = await teacher()
  await student(owner, 'Ana')
  const login = (pin) => call('student/login', { code: owner.code, name: 'ana', pin })

  for (let i = 0; i < 4; i++) refused(await login('0000'), 401, 'wrong_login')
  assert.equal((await login('1234')).code, 200, 'the right PIN starts the count again')
  for (let i = 0; i < 5; i++) refused(await login('0000'), 401, 'wrong_login')
  const waiting = await login('1234')
  refused(waiting, 429, 'wait')
  assert.equal(waiting.seconds, 300)
  clock.time += 299_999
  refused(await login('1234'), 429, 'wait')
  clock.time += 1
  refused(await login('0000'), 401, 'wrong_login')
  assert.equal((await login('1234')).code, 200, 'after the wait there are five new tries')
})

test('a name that does not exist gets exactly the same answers as a wrong PIN', async (t) => {
  const { call, teacher, student } = classroom(t)
  const owner = await teacher()
  await student(owner, 'Ana')
  const tries = async (body) => {
    const seen = []
    for (let i = 0; i < 7; i++) seen.push(await call('student/login', { pin: '0000', ...body }))
    return seen.map(({ code, text }) => [code, text])
  }
  const real = await tries({ code: owner.code, name: 'Ana' })
  assert.deepEqual(await tries({ code: owner.code, name: 'Nobody' }), real)
  assert.deepEqual(await tries({ code: 'ZZZZZZ', name: 'Ana' }), real)

  const teacherTries = async (email) => {
    const seen = []
    for (let i = 0; i < 7; i++) seen.push(await call('teacher/login', { email, password: 'wrong password' }))
    return seen.map(({ code, text }) => [code, text])
  }
  assert.deepEqual(await teacherTries('nobody@example.com'), await teacherTries('reyes@example.com'))
})

test('many tries at the same moment do not give more than five', async (t) => {
  const { call, teacher, student } = classroom(t)
  const owner = await teacher()
  await student(owner, 'Ana')
  const results = await Promise.all(Array.from({ length: 20 }, (_, i) => call('student/login', { code: owner.code, name: 'Ana', pin: String(5000 + i) })))
  assert.equal(results.filter((r) => r.error === 'wrong_login').length, 5)
  assert.equal(results.filter((r) => r.error === 'wait').length, 15)
})

test('a PIN reset gives a new PIN once, ends every login and the wait', async (t) => {
  const { call, teacher, student } = classroom(t)
  const owner = await teacher()
  const ana = await student(owner, 'Ana')
  const login = (pin) => call('student/login', { code: owner.code, name: 'Ana', pin })
  for (let i = 0; i < 5; i++) await login('0000')
  const { pin } = await call('student/reset-pin', { studentId: ana.id }, { token: owner.token })
  assert.match(pin, /^\d{4}$/)
  refused(await call('student/me', {}, { token: ana.token }), 401, 'signed_out')
  if (pin !== '1234') refused(await login('1234'), 401, 'wrong_login')
  assert.equal((await login(pin)).code, 200)
})

// ---- Who may see what ----

test('every route except status and the logins needs the right kind of login', async (t) => {
  const { call, teacher, student } = classroom(t)
  const owner = await teacher()
  const ana = await student(owner, 'Ana')
  assert.equal((await call('status')).ok, true)
  const forTeachers = ['class/create', 'class/list', 'class/new-code', 'class/overview', 'class/student', 'student/approve', 'student/decline', 'student/reset-pin', 'student/remove', 'assignment/create', 'assignment/list', 'assignment/end']
  const forStudents = ['student/me', 'sync']
  for (const route of [...forTeachers, ...forStudents, 'logout']) {
    refused(await call(route), 401, 'signed_out')
    refused(await call(route, {}, { token: 'x'.repeat(43) }), 401, 'signed_out')
  }
  for (const route of forTeachers) refused(await call(route, { role: 'teacher', classId: owner.classId }, { token: ana.token }), 403, 'not_allowed')
  for (const route of forStudents) refused(await call(route, { studentId: ana.id }, { token: owner.token }), 403, 'not_allowed')
})

test("a teacher cannot reach another teacher's class, students or assignments", async (t) => {
  const { call, teacher, student } = classroom(t)
  const owner = await teacher()
  const ana = await student(owner, 'Ana')
  const waiting = await student(owner, 'Wendy', { approve: false })
  const { id } = await call('assignment/create', { classId: owner.classId, ref: LESSON }, { token: owner.token })
  const other = await teacher('Teacher Cruz', 'cruz@example.com')
  const as = { token: other.token }

  for (const [route, body] of [
    ['class/overview', { classId: owner.classId }],
    ['class/new-code', { classId: owner.classId }],
    ['class/student', { studentId: ana.id }],
    ['student/approve', { studentId: waiting.id, guardianAgreed: true }],
    ['student/decline', { studentId: waiting.id }],
    ['student/reset-pin', { studentId: ana.id }],
    ['student/remove', { studentId: ana.id }],
    ['assignment/create', { classId: owner.classId, ref: LESSON_2 }],
    ['assignment/create', { classId: other.classId, studentId: ana.id, ref: LESSON_2 }],
    ['assignment/list', { classId: owner.classId }],
    ['assignment/end', { id }],
  ]) refused(await call(route, body, as), 404, 'not_found')

  // Nothing changed for the owner.
  assert.equal((await call('student/me', {}, { token: ana.token })).code, 200)
  const overview = await call('class/overview', { classId: owner.classId }, { token: owner.token })
  assert.deepEqual([overview.class.code, overview.students.length, overview.pending.length], [owner.code, 1, 1])
  assert.equal((await call('assignment/list', { classId: owner.classId }, { token: owner.token })).assignments.length, 1)
})

test('a student who names another student still writes and reads only their own data', async (t) => {
  const { call, clock, teacher, student } = classroom(t)
  const owner = await teacher()
  const ana = await student(owner, 'Ana')
  const ben = await student(owner, 'Ben')
  await call('sync', { answers: [answerOf('ana-answer-1', { at: clock.time, question: 'Only for Ana' })], mastery: [{ ref: LESSON, value: 0.9, due: 1, updatedAt: clock.time }] }, { token: ana.token })
  const asBen = await call('sync', { studentId: ana.id, id: ana.id, restore: true, mastery: [{ ref: LESSON, value: 0.1, due: 1, updatedAt: clock.time }] }, { token: ben.token })
  assert.deepEqual(asBen.answers, [])
  assert.deepEqual(asBen.mastery.map((m) => m.value), [0.1])
  assert.ok(!asBen.text.includes('Only for Ana'))
  assert.equal((await call('class/student', { studentId: ana.id }, { token: owner.token })).mastery[0].value, 0.9)
  // The same answer id from two students is two answers.
  await call('sync', { answers: [answerOf('ana-answer-1', { at: clock.time })] }, { token: ben.token })
  assert.equal((await call('sync', { restore: true }, { token: ben.token })).answers.length, 1)
})

// ---- Sharing progress ----

test('sharing twice saves every answer once', async (t) => {
  const { call, clock, teacher, student } = classroom(t)
  const owner = await teacher()
  const ana = await student(owner, 'Ana')
  const batch = {
    sentAt: clock.time,
    answers: [answerOf('answer-0001', { at: clock.time - 2000 }), answerOf('answer-0002', { at: clock.time - 1000, correct: false, answer: '5' })],
    mastery: [{ ref: LESSON, value: 0.35, due: 7, updatedAt: clock.time - 1000 }],
    streak: { days: 3, lastDay: '2027-01-11' },
  }
  const first = await call('sync', batch, { token: ana.token })
  assert.deepEqual(first.saved, ['answer-0001', 'answer-0002'])
  const second = await call('sync', { ...batch, restore: true }, { token: ana.token })
  assert.deepEqual(second.saved, first.saved, 'confirmed again, so the device can stop sending them')
  assert.deepEqual(second.answers.map((a) => [a.id, a.correct]), [['answer-0002', false], ['answer-0001', true]])
  assert.deepEqual(second.mastery, [{ ref: LESSON, value: 0.35, due: 7, updatedAt: clock.time - 1000 }])
  assert.deepEqual(second.streak, { days: 3, lastDay: '2027-01-11' })

  const seen = await call('class/student', { studentId: ana.id }, { token: owner.token })
  assert.deepEqual(seen.mistakes.map((m) => [m.answer, m.expected]), [['5', '4']])
  assert.equal(seen.answerTimes.length, 2)
  const overview = await call('class/overview', { classId: owner.classId }, { token: owner.token })
  assert.deepEqual(overview.students[0].mastery, { [LESSON]: 0.35 })
  assert.equal(overview.students[0].lastAnswerAt, clock.time - 1000)
  assert.equal(overview.students[0].lastActive, clock.time)
})

test('two devices: for each lesson the newest update wins, in any order', async (t) => {
  const { call, clock, teacher, student } = classroom(t)
  const owner = await teacher()
  const phone = await student(owner, 'Ana')
  const tablet = await call('student/login', { code: owner.code, name: 'Ana', pin: '1234' })
  const at = (minutes) => clock.time - minutes * 60_000
  await call('sync', { mastery: [{ ref: LESSON, value: 0.8, due: 9, updatedAt: at(10) }, { ref: LESSON_2, value: 0.2, due: 3, updatedAt: at(30) }] }, { token: tablet.token })
  const merged = await call('sync', { mastery: [{ ref: LESSON, value: 0.4, due: 2, updatedAt: at(20) }, { ref: LESSON_2, value: 0.5, due: 4, updatedAt: at(5) }] }, { token: phone.token })
  assert.deepEqual(merged.mastery.map((m) => [m.ref, m.value, m.due]), [[LESSON, 0.8, 9], [LESSON_2, 0.5, 4]])
})

test('the streak keeps the newest day and never goes back', async (t) => {
  const { call, teacher, student } = classroom(t)
  const ana = await student(await teacher(), 'Ana')
  const send = async (days, lastDay) => Object.values((await call('sync', { streak: { days, lastDay } }, { token: ana.token })).streak)
  assert.deepEqual(await send(4, '2027-01-10'), [4, '2027-01-10'])
  assert.deepEqual(await send(9, '2027-01-08'), [4, '2027-01-10'])
  assert.deepEqual(await send(1, '2027-01-11'), [1, '2027-01-11'])
  assert.deepEqual(await send(5, '2027-01-11'), [5, '2027-01-11'])
  assert.deepEqual(await send(2, '2027-01-11'), [5, '2027-01-11'])
  for (const [days, lastDay] of [[99, '2028-01-01'], [-1, '2027-01-11'], [6, '2027-02-31'], ['6', '2027-01-11']]) assert.deepEqual(await send(days, lastDay), [5, '2027-01-11'])
})

test('a device with a wrong clock cannot write in the future or win every time', async (t) => {
  const { call, clock, teacher, student } = classroom(t)
  const ana = await student(await teacher(), 'Ana')
  const ahead = clock.time + 400 * DAY
  const fast = await call('sync', { sentAt: ahead, mastery: [{ ref: LESSON, value: 0.9, due: 1, updatedAt: ahead - 60_000 }] }, { token: ana.token })
  assert.equal(fast.mastery[0].updatedAt, clock.time - 60_000, 'corrected by the difference')
  const noClock = await call('sync', { mastery: [{ ref: LESSON_2, value: 0.9, due: 1, updatedAt: ahead }] }, { token: ana.token })
  assert.equal(noClock.mastery[1].updatedAt, clock.time)
  const later = await call('sync', { sentAt: clock.time, mastery: [{ ref: LESSON, value: 0.3, due: 1, updatedAt: clock.time - 1000 }] }, { token: ana.token })
  assert.equal(later.mastery[0].value, 0.3)
})

test('answers that can never be saved are rejected by id, the rest is saved', async (t) => {
  const { call, clock, teacher, student } = classroom(t)
  const ana = await student(await teacher(), 'Ana')
  const at = clock.time
  const result = await call('sync', {
    restore: true,
    answers: [answerOf('good-answer', { at, question: 'x'.repeat(900) }), answerOf('bad-lesson-1', { at, ref: '1XX-Ia-1' }), answerOf('bad-correct1', { at, correct: 'yes' }), answerOf('bad-time-001', {}), answerOf('short', { at }), null, 7],
    mastery: [null, { ref: LESSON, value: 1.5, updatedAt: at }, { ref: LESSON, value: '1', updatedAt: at }, { ref: '__proto__', value: 1, updatedAt: at }, { ref: LESSON_2, value: 1, due: -1, updatedAt: at }],
  }, { token: ana.token })
  assert.deepEqual(result.saved, ['good-answer'])
  assert.deepEqual(result.rejected, ['bad-lesson-1', 'bad-correct1', 'bad-time-001', 'short'])
  assert.equal(result.answers[0].question.length, 500)
  assert.deepEqual(result.mastery, [])
  refused(await call('sync', { answers: Array(101).fill(answerOf('too-many-01', { at })) }, { token: ana.token }), 400, 'invalid')
  refused(await call('sync', { answers: 'all of them' }, { token: ana.token }), 400, 'invalid')
})

// ---- Removing a student ----

test('removing a student deletes everything about them, also inside the file', async (t) => {
  const { call, clock, db, file, teacher, student } = classroom(t)
  const owner = await teacher()
  const ana = await student(owner, 'Anastasia Removable')
  const ben = await student(owner, 'Ben Stays')
  for (const [who, word] of [[ana, 'ANASECRETQUESTION'], [ben, 'BENQUESTION']]) {
    await call('sync', { answers: [answerOf('answer-0001', { at: clock.time, question: word })], mastery: [{ ref: LESSON, value: 0.5, due: 1, updatedAt: clock.time }] }, { token: who.token })
    await call('assignment/create', { classId: owner.classId, studentId: who.id, ref: LESSON_2, note: `note ${word}` }, { token: owner.token })
  }
  assert.ok(readFileSync(file).includes('ANASECRETQUESTION'))

  assert.equal((await call('student/remove', { studentId: ana.id }, { token: owner.token })).ok, true)
  refused(await call('student/me', {}, { token: ana.token }), 401, 'signed_out')
  assert.deepEqual([db.masteryOf(ana.id).length, db.answersOf(ana.id, 10).length, db.assignmentsFor(owner.classId, ana.id).length], [0, 0, 0])
  const bytes = readFileSync(file)
  assert.ok(!bytes.includes('ANASECRETQUESTION') && !bytes.includes('Anastasia'), 'wiped from the file')
  assert.ok(bytes.includes('BENQUESTION'))
  assert.equal((await call('class/student', { studentId: ben.id }, { token: owner.token })).mastery.length, 1)
})

// ---- Assignments ----

test('assign, list and end a lesson; 70% finishes it', async (t) => {
  const { call, clock, teacher, student } = classroom(t)
  const owner = await teacher()
  const as = { token: owner.token }
  const ana = await student(owner, 'Ana')
  const ben = await student(owner, 'Ben')
  const give = (body) => call('assignment/create', { classId: owner.classId, ...body }, as)
  const note = 'Try this <b>one</b> next.'

  assert.equal((await give({ ref: LESSON, due: '2027-01-18' })).code, 200)
  const forAna = await give({ studentId: ana.id, ref: LESSON_2, due: '2027-01-15', note })
  assert.equal(forAna.code, 200)

  const seen = await call('sync', {}, { token: ana.token })
  assert.deepEqual(seen.assignments.map((a) => [a.ref, a.due, a.note, a.done]), [[LESSON_2, '2027-01-15', note, false], [LESSON, '2027-01-18', '', false]])
  assert.deepEqual((await call('sync', {}, { token: ben.token })).assignments.map((a) => a.ref), [LESSON])

  refused(await give({ studentId: ana.id, ref: LESSON_2 }), 409, 'already_assigned')
  refused(await give({ studentId: ben.id, ref: LESSON }), 409, 'already_assigned')
  refused(await give({ ref: LESSON }), 409, 'already_assigned')

  // Seven right answers of 0.1 each are not exactly 0.7 in a computer.
  const value = Array(8).fill(0.1).reduce((sum, step) => sum + step, 0) - 0.1
  const done = await call('sync', { mastery: [{ ref: LESSON, value, due: 1, updatedAt: clock.time }] }, { token: ana.token })
  assert.equal(done.assignments.find((a) => a.ref === LESSON).done, true)
  const list = await call('assignment/list', { classId: owner.classId }, as)
  assert.deepEqual(list.assignments.map((a) => [a.ref, a.finished, a.students]), [[LESSON_2, 0, 1], [LESSON, 1, 2]])

  assert.equal((await call('assignment/end', { id: forAna.id }, as)).ok, true)
  refused(await call('assignment/end', { id: forAna.id }, as), 404, 'not_found')
  assert.deepEqual((await call('sync', {}, { token: ana.token })).assignments.map((a) => a.ref), [LESSON])
  assert.equal((await give({ studentId: ana.id, ref: LESSON_2 })).code, 200, 'can be given again after it ended')
})

test('an assignment needs a lesson of the class grade, a real date and a short note', async (t) => {
  const { call, teacher } = classroom(t)
  const owner = await teacher()
  for (const wrong of [{ ref: '5MG-Ia-1' }, { ref: 'nope' }, {}, { ref: LESSON, due: 'Friday' }, { ref: LESSON, due: '2027-02-30' }, { ref: LESSON, note: 'x'.repeat(81) }]) {
    refused(await call('assignment/create', { classId: owner.classId, ...wrong }, { token: owner.token }), 400, 'invalid')
  }
})

test('a lesson given to the class and to one student is one card', async (t) => {
  const { call, teacher, student } = classroom(t)
  const owner = await teacher()
  const ana = await student(owner, 'Ana')
  await student(owner, 'Ben')
  const give = (body) => call('assignment/create', { classId: owner.classId, ref: LESSON, ...body }, { token: owner.token })
  await give({ studentId: ana.id, due: '2027-01-15' })
  assert.equal((await give({ due: '2027-01-20' })).code, 200, 'Ben does not have it yet')
  assert.deepEqual((await call('sync', {}, { token: ana.token })).assignments.map((a) => a.due), ['2027-01-15'])
})

// ---- The door ----

test('requests through a tunnel or from another website are refused', async (t) => {
  const { call, teacher } = classroom(t)
  const owner = await teacher()
  const headers = { 'x-forwarded-for': '203.0.113.7' }
  refused(await call('status', {}, { headers }), 403, 'classroom_only')
  refused(await call('class/list', {}, { headers, token: owner.token }), 403, 'classroom_only')
  refused(await call('status', {}, { headers: { 'x-forwarded-for': '' } }), 403, 'classroom_only')
  for (const origin of ['https://evil.example', 'null', 'http://192.168.1.5:9999']) refused(await call('status', {}, { headers: { origin } }), 403, 'classroom_only')
  assert.equal((await call('status', {}, { headers: { origin: 'http://192.168.1.5:8787' } })).code, 200)
})

test('unknown routes, other methods and broken bodies are refused', async (t) => {
  const { call } = classroom(t)
  for (const route of ['nothing', '', 'constructor', '__proto__', 'class/list/']) refused(await call(route), 404, 'not_found')
  refused(await call('status', {}, { method: 'GET' }), 405, 'method_not_allowed')
  refused(await call('status', '{broken'), 400, 'invalid_json')
  refused(await call('status', '[1]'), 400, 'invalid_json')
  refused(await call('status', { x: 'y'.repeat(64_000) }), 413, 'payload_too_large')
})

test('one device cannot send login attempts without end', async (t) => {
  const { call, clock } = classroom(t)
  const guess = (i) => call('student/join', { code: `AAAA${10 + i}`, name: 'x', pin: '1234' }, { ip: '10.1.1.1' })
  for (let i = 0; i < 30; i++) refused(await guess(i), 404, 'wrong_code')
  refused(await guess(31), 429, 'too_many_requests')
  clock.time += 60_000
  refused(await guess(32), 404, 'wrong_code')
})

test('no PIN, password or token is stored or sent back as plain text', async (t) => {
  const { call, db, file, teacher, student } = classroom(t)
  const owner = await teacher()
  const ana = await student(owner, 'Ana', { pin: '7391' })
  const bytes = readFileSync(file)
  for (const secret of [PASSWORD, owner.token, ana.token]) assert.ok(!bytes.includes(secret))
  assert.match(db.studentByName(owner.classId, 'ana').pin_hash, /^[0-9a-f]{32}:[0-9a-f]{64}$/)
  for (const route of ['class/overview', 'class/list']) assert.doesNotMatch((await call(route, { classId: owner.classId }, { token: owner.token })).text, /hash|7391/)
  assert.doesNotMatch((await call('student/me', {}, { token: ana.token })).text, /hash|7391/)
})

// ---- Where it is kept ----

test('the data folder can never be inside the project', () => {
  const before = process.env.SIBOL_DATA_DIR
  try {
    for (const dir of ['.', 'dist', 'public/data']) {
      process.env.SIBOL_DATA_DIR = join(ROOT, dir)
      assert.throws(dataDir, /outside the project/)
    }
    assert.equal(isInsideProject(join(ROOT, '..', 'elsewhere')), false)
  } finally {
    if (before === undefined) delete process.env.SIBOL_DATA_DIR
    else process.env.SIBOL_DATA_DIR = before
  }
})

test('the teacher key is made once and kept', (t) => {
  const dir = join(tempDir(t).dir, 'new-folder')
  const first = teacherKey(dir)
  assert.equal(first.created, true)
  assert.match(first.key, /^[A-HJKMNP-Z2-9]{6}$/)
  assert.deepEqual(teacherKey(dir), { key: first.key, created: false })
})

test('the real hub serves the classroom, keeps it after a restart and does not log secrets', async (t) => {
  const { dir, closing } = tempDir(t)
  const port = await new Promise((done) => {
    const probe = createServer().listen(0, '127.0.0.1', () => {
      const { port: free } = probe.address()
      probe.close(() => done(free))
    })
  })
  // Only what the hub needs, so no real key of this computer is used.
  const env = { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, SIBOL_DATA_DIR: dir, EDGE_HUB_PORT: String(port) }
  const base = `http://127.0.0.1:${port}`
  let log = ''
  async function startHub() {
    const hub = spawn(process.execPath, ['scripts/edge-hub.mjs'], { cwd: ROOT, env })
    hub.stdout.on('data', (text) => (log += text))
    hub.stderr.on('data', (text) => (log += text))
    const ended = new Promise((done) => hub.on('exit', done))
    const stop = () => (hub.kill(), ended)
    closing.push(stop)
    for (let i = 0; i < 100; i++) {
      if (await fetch(`${base}/api/ping`).then((r) => r.status === 204, () => false)) return stop
      await new Promise((done) => setTimeout(done, 100))
    }
    throw new Error(`the hub did not start: ${log}`)
  }
  const call = async (route, body = {}, headers = {}) => {
    const res = await fetch(`${base}/api/classroom/${route}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) })
    return { code: res.status, ...(await res.json()) }
  }

  const stop = await startHub()
  const { key } = teacherKey(dir)
  const made = await call('teacher/register', { name: 'Teacher Reyes', email: 'reyes@example.com', password: PASSWORD, key })
  assert.equal(made.code, 200)
  const as = { Authorization: `Bearer ${made.token}` }
  const { class: own } = await call('class/create', { grade: 5, section: 'Rosal' }, as)
  const ana = await call('student/join', { code: own.code, name: 'Ana Santos', pin: '7391' })
  assert.equal(ana.student.status, 'pending')
  refused(await call('status', {}, { 'X-Forwarded-For': '203.0.113.7' }), 403, 'classroom_only')
  assert.equal((await fetch(`${base}/api/classroom/status`)).status, 405)
  for (const path of ['/classroom.db', '/.sibol/classroom.db', '/..%2f..%2fclassroom.db', '/api/classroom.db']) {
    const res = await fetch(base + path)
    assert.ok(!(await res.text()).startsWith('SQLite'), path)
  }
  // The admin script works while the hub is running.
  const admin = (...args) => run(process.execPath, ['scripts/class-admin.mjs', ...args], { cwd: ROOT, env })
  assert.match((await admin('teacher-key')).stdout, new RegExp(key))
  const copy = join(dir, 'copy.db')
  await admin('backup', copy)
  const copied = openDb(copy)
  assert.equal(copied.teacherByEmail('reyes@example.com').name, 'Teacher Reyes')
  copied.close()
  await assert.rejects(admin('backup', copy), /already exists/)
  await assert.rejects(admin('backup', join(ROOT, 'copy.db')), /outside the project/)
  assert.equal(existsSync(join(ROOT, 'copy.db')), false)

  await stop()
  await startHub()
  assert.equal((await call('class/list', {}, as)).classes[0].section, 'Rosal')
  const reset = await admin('reset-password', 'Reyes@example.com')
  const password = /: (\w{12})/.exec(reset.stdout)[1]
  refused(await call('class/list', {}, as), 401, 'signed_out')
  refused(await call('teacher/login', { email: 'reyes@example.com', password: PASSWORD }), 401, 'wrong_login')
  assert.equal((await call('teacher/login', { email: 'reyes@example.com', password })).code, 200)
  await assert.rejects(admin('reset-password', 'nobody@example.com'), /No teacher account/)
  assert.equal(reset.stderr, '', 'no warning about SQLite')

  assert.match(log, /Classroom: ready/)
  assert.doesNotMatch(log, /ExperimentalWarning/)
  for (const secret of [key, PASSWORD, made.token, ana.token, '7391', 'Ana Santos', 'reyes@example.com']) assert.ok(!log.includes(secret), `the log holds ${secret}`)
})
