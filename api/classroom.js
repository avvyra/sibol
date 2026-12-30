// Classroom accounts and shared progress (D-020), served by scripts/edge-hub.mjs as
// POST /api/classroom/<route>. Every answer is JSON; a refusal is { error: '<code>' }.
//
// SECURITY
// - The login token travels in "Authorization: Bearer <token>". Who is asking comes
//   only from that token, never from an id or a role in the request.
// - A teacher reaches only their own classes, a student only themself. Someone
//   else's id gets the same not_found as an id that does not exist.
// - Requests from a tunnel or another website are refused.
// - It does not use guard() of _shared.js: with an online rate-limit store in .env,
//   guard() needs the internet and sends the caller's address there. This one counts
//   on the laptop, so a class works with no internet and nothing about it leaves.

import { createHash, randomBytes, randomInt, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { parseBody } from './_shared.js'
import { getAllContent } from '../src/lib/content-catalog.js'
import { isSupportedGrade } from '../src/lib/grades.js'

const scrypt = promisify(scryptCallback)

const PREFIX = '/api/classroom/'
const MAX_BODY_BYTES = 64_000
const DAY = 86_400_000
const STUDENT_SESSION = 30 * DAY
const TEACHER_SESSION = DAY / 2
const MAX_WRONG_TRIES = 5
const WAIT = 5 * 60_000
const REQUESTS_PER_MINUTE = 240
const LOGINS_PER_MINUTE = 30 // each one costs the laptop a slow password check
const MAX_ANSWERS = 100
const MAX_MASTERY = 200
const RESTORED_ANSWERS = 200 // as many as the device keeps (lib/history.js)
const SHOWN_MISTAKES = 20
const ASSIGNMENT_DONE = 70 // percent

const gradeByRef = new Map(getAllContent().map((lesson) => [lesson.ref, lesson.grade]))

class Refused extends Error {
  constructor(status, code, extra = {}) {
    super(code)
    Object.assign(this, { status, body: { error: code, ...extra } })
  }
}
const invalid = (field) => new Refused(400, 'invalid', { field })
const notFound = () => new Refused(404, 'not_found')

// ---- Passwords, PINs and tokens ----

export async function hashSecret(secret) {
  const salt = randomBytes(16)
  return `${salt.toString('hex')}:${(await scrypt(secret, salt, 32)).toString('hex')}`
}

async function secretMatches(secret, stored) {
  const [salt, hash] = stored.split(':').map((part) => Buffer.from(part, 'hex'))
  return timingSafeEqual(await scrypt(secret, salt, hash.length), hash)
}

const sha256 = (value) => createHash('sha256').update(value).digest()
const tokenHash = (token) => sha256(token).toString('hex')

// ---- What a request may contain ----

// One line of plain text: no control characters, no double spaces.
const line = (value) => (typeof value === 'string' ? value.normalize('NFC').replace(/\s+/g, ' ').replace(/\p{Cc}/gu, '').trim() : '')

function required(value, field, max) {
  const text = line(value)
  if (!text || text.length > max) throw invalid(field)
  return text
}

function matching(value, field, pattern) {
  if (typeof value !== 'string' || !pattern.test(value)) throw invalid(field)
  return value
}

const nameKey = (name) => name.toLowerCase()
const readCode = (value) => line(value).toUpperCase()
const readPin = (value) => matching(value, 'pin', /^\d{4}$/)
const readEmail = (value) => matching(line(value).toLowerCase(), 'email', /^(?=.{3,254}$)[^\s@]+@[^\s@]+$/)
const readPassword = (value) => matching(value, 'password', /^[^]{8,200}$/)

function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
}

function readList(value, field, max) {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.length > max) throw invalid(field)
  return value
}

// ---- The routes ----

export function createClassroom({ db, key, now = Date.now }) {
  const counters = new Map() // requests in this minute, for each device
  const strangers = new Map() // wrong tries for accounts that do not exist, and for the teacher key
  const nobody = hashSecret(randomBytes(16).toString('hex')) // checked when there is no account

  function countRequest(bucket, ip, limit) {
    const minute = Math.floor(now() / 60_000)
    if (counters.minute !== minute) {
      counters.clear()
      counters.minute = minute
    }
    const id = `${bucket}:${ip}`
    counters.set(id, (counters.get(id) ?? 0) + 1)
    if (counters.get(id) > limit) throw new Refused(429, 'too_many_requests')
  }

  // Five wrong tries, then a wait of five minutes. The try is counted before the slow
  // check, so sending many at once does not give more tries. An account that does not
  // exist takes as long, waits as long and gets the same error as a wrong PIN.
  async function limitTries({ tries, save, check, error }) {
    const time = now()
    if (tries.locked_until > time) throw new Refused(429, 'wait', { seconds: Math.ceil((tries.locked_until - time) / 1000) })
    const count = (tries.locked_until ? 0 : tries.wrong_tries) + 1
    save(count, count >= MAX_WRONG_TRIES ? time + WAIT : 0)
    if (!(await check())) throw new Refused(401, error)
    save(0, 0)
  }

  function strangerTries(id) {
    if (strangers.size > 5000) strangers.clear()
    return {
      tries: strangers.get(id) ?? { wrong_tries: 0, locked_until: 0 },
      save: (wrong_tries, locked_until) => strangers.set(id, { wrong_tries, locked_until }),
    }
  }

  function startSession(add, id, checkedHash, length) {
    db.clearOldSessions(now())
    const token = randomBytes(32).toString('base64url')
    if (!add(tokenHash(token), id, checkedHash, now() + length)) throw new Refused(401, 'wrong_login')
    return token
  }

  const ownClass = (teacher, id) => (typeof id === 'string' && db.classOf(teacher.id, id)) || notFoundHere()
  const ownStudent = (teacher, id) => (typeof id === 'string' && db.studentOf(teacher.id, id)) || notFoundHere()
  function notFoundHere() {
    throw notFound()
  }

  function studentView(id) {
    const { approved, classId, grade, section, teacher, ...student } = db.studentCard(id)
    return { ...student, status: approved ? 'approved' : 'pending', class: { id: classId, grade, section, teacher } }
  }

  const isDone = (value) => Math.round((value ?? 0) * 100) >= ASSIGNMENT_DONE

  // For each approved student of a class: lesson -> mastery.
  function masteryByStudent(classId) {
    const byStudent = new Map(db.approvedIn(classId).map(({ id }) => [id, {}]))
    for (const { studentId, ref, value } of db.masteryIn(classId)) byStudent.get(studentId)[ref] = value
    return byStudent
  }

  // One card for each lesson, also when it was given to the class and to the student.
  function assignmentsOf(studentId, classId) {
    const mastery = new Map(db.masteryOf(studentId).map(({ ref, value }) => [ref, value]))
    const seen = new Set()
    return db.assignmentsFor(classId, studentId)
      .filter(({ ref }) => !seen.has(ref) && seen.add(ref))
      .map((assignment) => ({ ...assignment, done: isDone(mastery.get(assignment.ref)) }))
  }

  // Lets the device throw away what can never be saved, instead of sending it forever.
  function readAnswers(list, fixTime) {
    const good = []
    const rejected = []
    for (const a of list) {
      const id = typeof a?.id === 'string' && /^[\w-]{8,64}$/.test(a.id) ? a.id : null
      const at = fixTime(a?.at)
      if (id && at && gradeByRef.has(a.ref) && typeof a.correct === 'boolean') {
        const [question, answer, expected] = [a.question, a.answer, a.expected].map((text) => line(text).slice(0, 500))
        good.push({ id, ref: a.ref, correct: a.correct, question, answer, expected, at })
      } else if (typeof a?.id === 'string') rejected.push(a.id.slice(0, 64))
    }
    return { good, rejected }
  }

  function readMastery(list, fixTime) {
    return list.flatMap((m) => {
      const updatedAt = fixTime(m?.updatedAt)
      const due = m?.due ?? 0
      const good = updatedAt && gradeByRef.has(m.ref) && typeof m.value === 'number' && m.value >= 0 && m.value <= 1 && Number.isSafeInteger(due) && due >= 0
      return good ? [{ ref: m.ref, value: m.value, due, updatedAt }] : []
    })
  }

  function readStreak(streak) {
    if (!streak) return null
    const tomorrow = new Date(now() + DAY).toISOString().slice(0, 10) // the device may be a day ahead of UTC
    const good = Number.isInteger(streak.days) && streak.days >= 0 && streak.days <= 10_000 && isDate(streak.lastDay) && streak.lastDay <= tomorrow
    return good ? { days: streak.days, lastDay: streak.lastDay } : null
  }

  // role: who may call it. login: counts as a login attempt.
  const routes = {
    status: { run: () => ({ ok: true }) },

    'teacher/register': {
      login: true,
      async run(body, _, ip) {
        const name = required(body.name, 'name', 60)
        const email = readEmail(body.email)
        const password = readPassword(body.password)
        await limitTries({
          ...strangerTries(`key:${ip}`),
          check: () => timingSafeEqual(sha256(readCode(body.key)), sha256(key)),
          error: 'wrong_key',
        })
        const hash = await hashSecret(password)
        const id = db.addTeacher(name, email, hash)
        if (!id) throw new Refused(409, 'email_taken')
        return { token: startSession(db.addTeacherSession, id, hash, TEACHER_SESSION), teacher: { name } }
      },
    },
    'teacher/login': {
      login: true,
      async run(body) {
        const email = readEmail(body.email)
        const password = matching(body.password, 'password', /^[^]{1,200}$/)
        const teacher = db.teacherByEmail(email)
        await limitTries({
          ...(teacher ? { tries: teacher, save: (tries, until) => db.setTeacherTries(teacher.id, tries, until) } : strangerTries(`teacher:${email}`)),
          check: async () => (await secretMatches(password, teacher?.password_hash ?? (await nobody))) && Boolean(teacher),
          error: 'wrong_login',
        })
        return { token: startSession(db.addTeacherSession, teacher.id, teacher.password_hash, TEACHER_SESSION), teacher: { name: teacher.name } }
      },
    },
    logout: {
      role: 'any',
      run(_, who) {
        db.endSession(who.tokenHash)
        return { ok: true }
      },
    },

    'class/create': {
      role: 'teacher',
      run(body, teacher) {
        if (!isSupportedGrade(body.grade)) throw invalid('grade')
        return { class: db.addClass(teacher.id, body.grade, required(body.section, 'section', 40)) }
      },
    },
    'class/list': {
      role: 'teacher',
      run: (_, teacher) => ({ teacher: { name: teacher.name }, classes: db.classesOf(teacher.id) }),
    },
    'class/new-code': {
      role: 'teacher',
      run: (body, teacher) => ({ code: db.changeCode(ownClass(teacher, body.classId).id) }),
    },
    // The numbers themselves; averages and "needs help" are worked out by the dashboard.
    'class/overview': {
      role: 'teacher',
      run(body, teacher) {
        const own = ownClass(teacher, body.classId)
        const mastery = masteryByStudent(own.id)
        return {
          class: own,
          students: db.approvedIn(own.id).map((student) => ({ ...student, mastery: mastery.get(student.id) })),
          pending: db.pendingIn(own.id),
          now: now(),
        }
      },
    },
    'class/student': {
      role: 'teacher',
      run(body, teacher) {
        const { approvedAt, ...student } = ownStudent(teacher, body.studentId)
        if (!approvedAt) throw new Refused(409, 'pending')
        return {
          student: { ...student, approvedAt },
          mastery: db.masteryOf(student.id),
          mistakes: db.mistakesOf(student.id, SHOWN_MISTAKES),
          answerTimes: db.answerTimes(student.id, now() - 7 * DAY),
          assignments: assignmentsOf(student.id, student.classId),
          now: now(),
        }
      },
    },

    'student/join': {
      login: true,
      async run(body) {
        const name = required(body.name, 'name', 60)
        const pin = readPin(body.pin)
        const joined = db.classByCode(readCode(body.code))
        if (!joined) throw new Refused(404, 'wrong_code')
        const hash = await hashSecret(pin)
        const id = db.addStudent(joined.id, name, nameKey(name), hash)
        if (!id) throw new Refused(409, 'name_taken')
        return { token: startSession(db.addStudentSession, id, hash, STUDENT_SESSION), student: studentView(id) }
      },
    },
    'student/login': {
      login: true,
      async run(body) {
        const name = nameKey(required(body.name, 'name', 60))
        const pin = readPin(body.pin)
        const code = readCode(body.code)
        const joined = db.classByCode(code)
        const student = joined && db.studentByName(joined.id, name)
        await limitTries({
          ...(student ? { tries: student, save: (tries, until) => db.setStudentTries(student.id, tries, until) } : strangerTries(`student:${code}:${name}`)),
          check: async () => (await secretMatches(pin, student?.pin_hash ?? (await nobody))) && Boolean(student),
          error: 'wrong_login',
        })
        return { token: startSession(db.addStudentSession, student.id, student.pin_hash, STUDENT_SESSION), student: studentView(student.id) }
      },
    },
    // "Am I approved yet?" After a decline the account is gone, so the answer is signed_out.
    'student/me': {
      role: 'student',
      run: (_, student) => ({ student: studentView(student.id) }),
    },
    'student/approve': {
      role: 'teacher',
      run(body, teacher) {
        const student = ownStudent(teacher, body.studentId)
        if (body.guardianAgreed !== true) throw new Refused(400, 'guardian_required')
        db.approve(student.id, teacher.id, now())
        return { ok: true }
      },
    },
    'student/decline': {
      role: 'teacher',
      run(body, teacher) {
        const student = ownStudent(teacher, body.studentId)
        if (student.approvedAt) throw new Refused(409, 'already_approved')
        db.removeStudent(student.id)
        return { ok: true }
      },
    },
    // The only time the new PIN is sent; the database keeps its hash.
    'student/reset-pin': {
      role: 'teacher',
      async run(body, teacher) {
        const pin = String(randomInt(10_000)).padStart(4, '0')
        const hash = await hashSecret(pin)
        db.setPin(ownStudent(teacher, body.studentId).id, hash)
        return { pin }
      },
    },
    'student/remove': {
      role: 'teacher',
      run(body, teacher) {
        db.removeStudent(ownStudent(teacher, body.studentId).id)
        return { ok: true }
      },
    },

    // Safe to repeat. `sentAt` is the device's clock now: a clock that is wrong is
    // corrected by the difference, and no time can be in the future.
    sync: {
      role: 'student',
      run(body, student) {
        const card = db.studentCard(student.id)
        if (!card.approved) throw new Refused(403, 'pending')
        const time = now()
        const shift = Number.isSafeInteger(body.sentAt) && body.sentAt > 0 ? time - body.sentAt : 0
        const fixTime = (at) => (Number.isSafeInteger(at) && at > 0 ? Math.max(1, Math.min(time, at + shift)) : null)
        const { good, rejected } = readAnswers(readList(body.answers, 'answers', MAX_ANSWERS), fixTime)
        const mastery = readMastery(readList(body.mastery, 'mastery', MAX_MASTERY), fixTime)
        db.saveProgress(student.id, { answers: good, mastery, streak: readStreak(body.streak), now: time })
        return {
          saved: good.map(({ id }) => id),
          rejected,
          mastery: db.masteryOf(student.id),
          streak: db.streakOf(student.id),
          assignments: assignmentsOf(student.id, card.classId),
          // The review list, for a device that does not have it yet.
          ...(body.restore === true ? { answers: db.answersOf(student.id, RESTORED_ANSWERS).map((a) => ({ ...a, correct: Boolean(a.correct) })) } : {}),
        }
      },
    },

    'assignment/create': {
      role: 'teacher',
      run(body, teacher) {
        const own = ownClass(teacher, body.classId)
        const studentId = body.studentId ?? null
        const mastery = masteryByStudent(own.id)
        if (studentId !== null && !mastery.has(studentId)) throw notFound()
        if (gradeByRef.get(body.ref) !== own.grade) throw invalid('ref')
        const due = body.due ?? null
        if (due !== null && !isDate(due)) throw invalid('due')
        const note = line(body.note ?? '')
        if (note.length > 80) throw invalid('note')

        // Refused when it would give nobody anything new, and someone still has it open.
        const open = db.assignmentsIn(own.id).filter(({ ref }) => ref === body.ref)
        const forClass = open.some((assignment) => assignment.studentId === null)
        const unfinished = (studentId ? [studentId] : [...mastery.keys()]).filter((id) => !isDone(mastery.get(id)[body.ref]))
        const hasIt = (id) => forClass || open.some((assignment) => assignment.studentId === id)
        if (unfinished.length ? unfinished.every(hasIt) : forClass && !mastery.size) throw new Refused(409, 'already_assigned')

        return { id: db.addAssignment(own.id, { studentId, ref: body.ref, due, note, now: now() }) }
      },
    },
    'assignment/list': {
      role: 'teacher',
      run(body, teacher) {
        const own = ownClass(teacher, body.classId)
        const mastery = masteryByStudent(own.id)
        return {
          assignments: db.assignmentsIn(own.id).map((assignment) => {
            const students = assignment.studentId ? [assignment.studentId] : [...mastery.keys()]
            return { ...assignment, students: students.length, finished: students.filter((id) => isDone(mastery.get(id)?.[assignment.ref])).length }
          }),
        }
      },
    },
    'assignment/end': {
      role: 'teacher',
      run(body, teacher) {
        if (typeof body.id !== 'string' || !db.endAssignment(teacher.id, body.id, now())) throw notFound()
        return { ok: true }
      },
    },
  }

  function whoIsAsking(req, role) {
    const token = /^Bearer ([\w-]{43})$/.exec(req.headers.authorization ?? '')?.[1]
    const session = token && db.session(tokenHash(token), now())
    if (!session) throw new Refused(401, 'signed_out')
    const isTeacher = session.teacherId !== null
    if (role !== 'any' && role !== (isTeacher ? 'teacher' : 'student')) throw new Refused(403, 'not_allowed')
    return { id: isTeacher ? session.teacherId : session.studentId, name: session.teacherName, tokenHash: tokenHash(token) }
  }

  return async function answer(req) {
    const path = new URL(req.url, 'http://hub.local').pathname
    const name = path.startsWith(PREFIX) ? path.slice(PREFIX.length) : ''
    const route = Object.hasOwn(routes, name) ? routes[name] : null
    if (!route) throw notFound()
    if (req.method !== 'POST') throw new Refused(405, 'method_not_allowed')
    const ip = req.socket?.remoteAddress ?? 'unknown'
    countRequest('all', ip, REQUESTS_PER_MINUTE)
    if (route.login) countRequest('login', ip, LOGINS_PER_MINUTE)
    const { body, error } = parseBody(req, MAX_BODY_BYTES)
    if (error) throw new Refused(error === 'payload_too_large' ? 413 : 400, error)
    if (typeof body !== 'object' || Array.isArray(body)) throw new Refused(400, 'invalid_json')
    return route.run(body, route.role ? whoIsAsking(req, route.role) : null, ip)
  }
}

// A tunnel adds x-forwarded-for; a phone on the classroom Wi-Fi does not.
function isFromTheClassroom({ headers }) {
  if (headers['x-forwarded-for'] !== undefined) return false
  if (!headers.origin) return true
  try {
    return new URL(headers.origin).host === headers.host
  } catch {
    return false
  }
}

// getAnswer: a function that gives the one from createClassroom.
export const classroomHandler = (getAnswer) => async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  try {
    if (!isFromTheClassroom(req)) throw new Refused(403, 'classroom_only')
    const answer = await getAnswer()
    res.status(200).json(await answer(req))
  } catch (error) {
    if (error instanceof Refused) return res.status(error.status).json(error.body)
    // Never the message in the reply, and never the request in the log.
    console.error(`Classroom: ${error?.code ?? error?.name}: ${error?.message}`)
    res.status(500).json({ error: 'server_error' })
  }
}

// Opened once. Imported here and not at the top, so the hub still starts, without
// classes, on a Node version that has no SQLite.
let opened = null
export function openClassroom() {
  opened ??= import('./classroom-db.js').then(({ openDb, teacherKey }) => {
    const { key, created } = teacherKey()
    return { answer: createClassroom({ db: openDb(), key }), key, created }
  })
  return opened
}

export default classroomHandler(async () => {
  try {
    return (await openClassroom()).answer
  } catch {
    throw new Refused(503, 'classroom_unavailable')
  }
})
