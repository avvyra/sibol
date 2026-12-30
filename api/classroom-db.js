// The classroom database: one SQLite file on the teacher's laptop (D-020).
// This file opens it, creates the tables and holds every query. Who may ask for
// what is decided in classroom.js.
//
// It lives outside the project, in ~/.sibol (SIBOL_DATA_DIR changes it), so it can
// never end up in git, in dist/ or at a web address.

import { randomBytes, randomInt } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { isAbsolute, join, relative, resolve } from 'node:path'

// Hides only the "SQLite is an experimental feature" line; other warnings still show.
const emitWarning = process.emitWarning
process.emitWarning = function (warning, ...rest) {
  if (!String(warning?.message ?? warning).startsWith('SQLite is an experimental')) emitWarning.call(process, warning, ...rest)
}
const { DatabaseSync } = await import('node:sqlite').finally(() => {
  process.emitWarning = emitWarning
})

const PROJECT = resolve(import.meta.dirname, '..')
const DB_FILE = 'classroom.db'
const KEY_FILE = 'teacher-key'

export function isInsideProject(path) {
  const rel = relative(PROJECT, resolve(path))
  return !/^\.\.([\\/]|$)/.test(rel) && !isAbsolute(rel)
}

export function dataDir() {
  const dir = resolve(process.env.SIBOL_DATA_DIR || join(homedir(), '.sibol'))
  if (isInsideProject(dir)) throw new Error('SIBOL_DATA_DIR must be a folder outside the project.')
  return dir
}

// Class codes and the teacher key: 6 characters without 0, O, 1, I and L.
const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const newCode = () => Array.from({ length: 6 }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('')
const newId = () => randomBytes(12).toString('base64url')

// The key a teacher needs to make an account. Created once, on the first start.
export function teacherKey(dir = dataDir()) {
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const file = join(dir, KEY_FILE)
  try {
    writeFileSync(file, newCode(), { flag: 'wx', mode: 0o600 })
    return { key: readFileSync(file, 'utf8').trim(), created: true }
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
    return { key: readFileSync(file, 'utf8').trim(), created: false }
  }
}

// Times are milliseconds. A student without approved_at is waiting for the teacher.
const SCHEMA = `
  CREATE TABLE teachers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    wrong_tries INTEGER NOT NULL DEFAULT 0,
    locked_until INTEGER NOT NULL DEFAULT 0
  ) STRICT;
  CREATE TABLE classes (
    id TEXT PRIMARY KEY,
    teacher_id TEXT NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
    grade INTEGER NOT NULL,
    section TEXT NOT NULL,
    code TEXT NOT NULL UNIQUE
  ) STRICT;
  CREATE INDEX classes_teacher ON classes(teacher_id);
  CREATE TABLE students (
    id TEXT PRIMARY KEY,
    class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    name_key TEXT NOT NULL,
    pin_hash TEXT NOT NULL,
    approved_at INTEGER,
    approved_by TEXT REFERENCES teachers(id),
    streak INTEGER NOT NULL DEFAULT 0,
    streak_day TEXT,
    last_active INTEGER,
    wrong_tries INTEGER NOT NULL DEFAULT 0,
    locked_until INTEGER NOT NULL DEFAULT 0,
    UNIQUE (class_id, name_key)
  ) STRICT;
  CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    teacher_id TEXT REFERENCES teachers(id) ON DELETE CASCADE,
    student_id TEXT REFERENCES students(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    CHECK ((teacher_id IS NULL) <> (student_id IS NULL))
  ) STRICT;
  CREATE TABLE mastery (
    student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    ref TEXT NOT NULL,
    value REAL NOT NULL CHECK (value BETWEEN 0 AND 1),
    due INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (student_id, ref)
  ) STRICT;
  CREATE TABLE answers (
    student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    id TEXT NOT NULL,
    ref TEXT NOT NULL,
    correct INTEGER NOT NULL,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    expected TEXT NOT NULL,
    at INTEGER NOT NULL,
    PRIMARY KEY (student_id, id)
  ) STRICT;
  CREATE INDEX answers_time ON answers(student_id, at);
  CREATE TABLE assignments (
    id TEXT PRIMARY KEY,
    class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    student_id TEXT REFERENCES students(id) ON DELETE CASCADE,
    ref TEXT NOT NULL,
    due TEXT,
    note TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    ended_at INTEGER
  ) STRICT;
  CREATE INDEX assignments_class ON assignments(class_id);
  PRAGMA user_version = 1;
`

const isTaken = (error) => error?.errcode === 2067 // SQLITE_CONSTRAINT_UNIQUE
const ACTIVE = 'ended_at IS NULL'

export function openDb(file = join(dataDir(), DB_FILE)) {
  const db = new DatabaseSync(file, { enableForeignKeyConstraints: true, timeout: 5000 })
  db.exec('PRAGMA secure_delete = ON') // a removed student is wiped from the file, not only unlinked

  const statements = new Map()
  const prepared = (sql) => {
    if (!statements.has(sql)) statements.set(sql, db.prepare(sql))
    return statements.get(sql)
  }
  const one = (sql, ...values) => prepared(sql).get(...values)
  const all = (sql, ...values) => prepared(sql).all(...values)
  const run = (sql, ...values) => Number(prepared(sql).run(...values).changes)

  function transaction(work) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const result = work()
      db.exec('COMMIT')
      return result
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }

  transaction(() => {
    if (one('PRAGMA user_version').user_version === 0) db.exec(SCHEMA)
  })

  // null when a unique value, such as an email or a name in a class, is taken.
  function insertUnique(sql, ...values) {
    try {
      run(sql, ...values)
      return values[0]
    } catch (error) {
      if (isTaken(error)) return null
      throw error
    }
  }

  // A new code each time until one is free.
  function withFreeCode(save) {
    for (;;) {
      const code = newCode()
      try {
        save(code)
        return code
      } catch (error) {
        if (!isTaken(error)) throw error
      }
    }
  }

  return {
    close: () => db.close(),
    // A complete copy, also while the hub is running. Never writes over a file.
    backup: (target) => run('VACUUM INTO ?', target),

    // ---- Teachers ----
    teacherByEmail: (email) => one('SELECT * FROM teachers WHERE email = ?', email),
    addTeacher: (name, email, hash) => insertUnique('INSERT INTO teachers (id, name, email, password_hash) VALUES (?, ?, ?, ?)', newId(), name, email, hash),
    setTeacherPassword: (id, hash) => transaction(() => {
      run('UPDATE teachers SET password_hash = ?, wrong_tries = 0, locked_until = 0 WHERE id = ?', hash, id)
      run('DELETE FROM sessions WHERE teacher_id = ?', id)
    }),
    setTeacherTries: (id, tries, until) => run('UPDATE teachers SET wrong_tries = ?, locked_until = ? WHERE id = ?', tries, until, id),

    // ---- Classes ----
    classesOf: (teacherId) => all('SELECT id, grade, section, code FROM classes WHERE teacher_id = ? ORDER BY rowid', teacherId),
    classOf: (teacherId, classId) => one('SELECT id, grade, section, code FROM classes WHERE teacher_id = ? AND id = ?', teacherId, classId),
    classByCode: (code) => one('SELECT * FROM classes WHERE code = ?', code),
    addClass(teacherId, grade, section) {
      const id = newId()
      const code = withFreeCode((free) => run('INSERT INTO classes (id, teacher_id, grade, section, code) VALUES (?, ?, ?, ?, ?)', id, teacherId, grade, section, free))
      return { id, grade, section, code }
    },
    changeCode: (classId) => withFreeCode((free) => run('UPDATE classes SET code = ? WHERE id = ?', free, classId)),

    // ---- Students ----
    studentByName: (classId, nameKey) => one('SELECT * FROM students WHERE class_id = ? AND name_key = ?', classId, nameKey),
    // A student as their own device sees it, with their class and teacher.
    studentCard: (id) => one(`
      SELECT s.id, s.name, s.approved_at IS NOT NULL AS approved, s.class_id AS classId, c.grade, c.section, t.name AS teacher
      FROM students s JOIN classes c ON c.id = s.class_id JOIN teachers t ON t.id = c.teacher_id WHERE s.id = ?`, id),
    studentOf: (teacherId, id) => one(`
      SELECT s.id, s.name, s.class_id AS classId, s.approved_at AS approvedAt, s.streak, s.last_active AS lastActive
      FROM students s JOIN classes c ON c.id = s.class_id WHERE c.teacher_id = ? AND s.id = ?`, teacherId, id),
    pendingIn: (classId) => all('SELECT id, name FROM students WHERE class_id = ? AND approved_at IS NULL ORDER BY rowid', classId),
    approvedIn: (classId) => all(`
      SELECT id, name, streak, last_active AS lastActive, (SELECT max(at) FROM answers WHERE student_id = students.id) AS lastAnswerAt
      FROM students WHERE class_id = ? AND approved_at IS NOT NULL ORDER BY name_key`, classId),
    addStudent: (classId, name, nameKey, hash) => insertUnique('INSERT INTO students (id, class_id, name, name_key, pin_hash) VALUES (?, ?, ?, ?, ?)', newId(), classId, name, nameKey, hash),
    approve: (id, teacherId, at) => run('UPDATE students SET approved_at = ?, approved_by = ? WHERE id = ? AND approved_at IS NULL', at, teacherId, id),
    setPin: (id, hash) => transaction(() => {
      run('UPDATE students SET pin_hash = ?, wrong_tries = 0, locked_until = 0 WHERE id = ?', hash, id)
      run('DELETE FROM sessions WHERE student_id = ?', id)
    }),
    setStudentTries: (id, tries, until) => run('UPDATE students SET wrong_tries = ?, locked_until = ? WHERE id = ?', tries, until, id),
    removeStudent: (id) => run('DELETE FROM students WHERE id = ?', id), // the other tables follow (ON DELETE CASCADE)

    // ---- Sessions ----
    // Only when the password or PIN is still the one that was checked: it can change,
    // or the student can be removed, while the slow check runs.
    addTeacherSession: (tokenHash, id, checkedHash, expires) =>
      run('INSERT INTO sessions (token_hash, teacher_id, expires_at) SELECT ?, id, ? FROM teachers WHERE id = ? AND password_hash = ?', tokenHash, expires, id, checkedHash) > 0,
    addStudentSession: (tokenHash, id, checkedHash, expires) =>
      run('INSERT INTO sessions (token_hash, student_id, expires_at) SELECT ?, id, ? FROM students WHERE id = ? AND pin_hash = ?', tokenHash, expires, id, checkedHash) > 0,
    session: (tokenHash, now) => one(`
      SELECT s.teacher_id AS teacherId, s.student_id AS studentId, t.name AS teacherName
      FROM sessions s LEFT JOIN teachers t ON t.id = s.teacher_id WHERE s.token_hash = ? AND s.expires_at > ?`, tokenHash, now),
    endSession: (tokenHash) => run('DELETE FROM sessions WHERE token_hash = ?', tokenHash),
    clearOldSessions: (now) => run('DELETE FROM sessions WHERE expires_at <= ?', now),

    // ---- Progress ----
    // All or nothing. An answer id that is already there is skipped, and for each
    // lesson the newest update wins.
    saveProgress: (studentId, { answers, mastery, streak, now }) => transaction(() => {
      for (const a of answers) {
        run('INSERT INTO answers (student_id, id, ref, correct, question, answer, expected, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING',
          studentId, a.id, a.ref, a.correct ? 1 : 0, a.question, a.answer, a.expected, a.at)
      }
      for (const m of mastery) {
        run(`INSERT INTO mastery (student_id, ref, value, due, updated_at) VALUES (?, ?, ?, ?, ?)
          ON CONFLICT DO UPDATE SET value = excluded.value, due = excluded.due, updated_at = excluded.updated_at
          WHERE excluded.updated_at > mastery.updated_at`, studentId, m.ref, m.value, m.due, m.updatedAt)
      }
      if (streak) {
        run(`UPDATE students SET streak = CASE WHEN streak_day = ?2 THEN max(streak, ?1) ELSE ?1 END, streak_day = ?2
          WHERE id = ?3 AND (streak_day IS NULL OR streak_day <= ?2)`, streak.days, streak.lastDay, studentId)
      }
      run('UPDATE students SET last_active = ? WHERE id = ?', now, studentId)
    }),
    streakOf: (studentId) => one('SELECT streak AS days, streak_day AS lastDay FROM students WHERE id = ?', studentId),
    masteryOf: (studentId) => all('SELECT ref, value, due, updated_at AS updatedAt FROM mastery WHERE student_id = ? ORDER BY ref', studentId),
    masteryIn: (classId) => all(`
      SELECT m.student_id AS studentId, m.ref, m.value FROM mastery m JOIN students s ON s.id = m.student_id
      WHERE s.class_id = ? AND s.approved_at IS NOT NULL ORDER BY m.ref`, classId),
    answersOf: (studentId, limit) => all('SELECT id, ref, correct, question, answer, expected, at FROM answers WHERE student_id = ? ORDER BY at DESC, rowid DESC LIMIT ?', studentId, limit),
    mistakesOf: (studentId, limit) => all('SELECT ref, question, answer, expected, at FROM answers WHERE student_id = ? AND correct = 0 ORDER BY at DESC, rowid DESC LIMIT ?', studentId, limit),
    answerTimes: (studentId, since) => all('SELECT at FROM answers WHERE student_id = ? AND at >= ? ORDER BY at', studentId, since).map((row) => row.at),

    // ---- Assignments ----
    addAssignment(classId, { studentId, ref, due, note, now }) {
      const id = newId()
      run('INSERT INTO assignments (id, class_id, student_id, ref, due, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', id, classId, studentId, ref, due, note, now)
      return id
    },
    // The nearest due date first, then those without one.
    assignmentsIn: (classId) => all(`SELECT id, student_id AS studentId, ref, due, note FROM assignments WHERE class_id = ? AND ${ACTIVE} ORDER BY due IS NULL, due, rowid`, classId),
    assignmentsFor: (classId, studentId) => all(`
      SELECT id, ref, due, note FROM assignments
      WHERE class_id = ? AND (student_id IS NULL OR student_id = ?) AND ${ACTIVE} ORDER BY due IS NULL, due, rowid`, classId, studentId),
    endAssignment: (teacherId, id, now) => run(`UPDATE assignments SET ended_at = ? WHERE id = ? AND ${ACTIVE} AND class_id IN (SELECT id FROM classes WHERE teacher_id = ?)`, now, id, teacherId),
  }
}
