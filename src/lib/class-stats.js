// Every number on the teacher dashboard. The screens only show what comes out of here.
// The rules are fixed in design-accounts/README.md ("Numbers on the dashboard").
//
// `lessons` is the curriculum of the class's grade, in teaching order. Lessons of other
// grades in a student's progress do not count, the same as on the student's own Profile.
// `now` is the time on the classroom laptop, because the laptop also stamped the answers.

import { daysUntil } from './assignments.js'
import { isLessonCompleted, isLessonStarted, summarizeLessons } from './progress.js'

const DAY_MS = 86_400_000
const WEEK = 7 // days
const HELP_BELOW = 40 // percent
const ENOUGH_STUDENTS = 4 // to call a lesson hard for the class
const HARDEST_MAX = 4
const FIRST_MAX = 3
const DUE_MAX = 3

const startOfDay = (time) => new Date(time).setHours(0, 0, 0, 0)

export const percent = (value) => Math.round((value ?? 0) * 100)
export const firstName = (name) => name.trim().split(/\s+/)[0]

// Calendar days, as a teacher counts them: an answer from last night is "yesterday".
export function daysSince(at, now) {
  return at ? Math.max(0, Math.round((startOfDay(now) - startOfDay(at)) / DAY_MS)) : null
}

// ---- One student ----

// Why a student needs help. Exactly one answer or none, so "Needs help" and "On track"
// can never overlap or leave someone out.
function helpReason({ started, pct, quietDays }) {
  if (!started) return 'new'
  if (pct < HELP_BELOW) return 'low' // the rounded number, so it always matches the screen
  return quietDays >= WEEK ? 'quiet' : null
}

function studentStats(student, lessons, now) {
  const entries = lessons.map((lesson) => {
    const answered = Object.hasOwn(student.mastery, lesson.ref)
    const score = student.mastery[lesson.ref] ?? 0
    return { lesson, answered, score, started: isLessonStarted(answered, score) }
  })
  const summary = summarizeLessons(entries)
  const lowest = entries.filter((entry) => entry.started).reduce((low, entry) => (!low || entry.score < low.score ? entry : low), null)
  // Progress whose answers were never shared: the last sharing is the nearest known day.
  const lastPractice = student.lastAnswerAt ?? (summary.started ? student.lastActive : null)
  const stats = {
    id: student.id,
    name: student.name,
    first: firstName(student.name),
    entries,
    started: summary.started,
    mastery: summary.averageStartedMastery,
    pct: percent(summary.averageStartedMastery),
    lowest,
    quietDays: daysSince(lastPractice, now),
    sharedDays: daysSince(student.lastActive, now),
  }
  return { ...stats, help: helpReason(stats), next: nextLesson(entries, lowest) }
}

// The lesson to work on: the lowest one that was started, or the first of the grade.
// When everything that was started is complete, the next new lesson.
function nextLesson(entries, lowest) {
  if (lowest && !isLessonCompleted(lowest.score)) return { ...lowest, kind: 'lowest' }
  const fresh = entries.find((entry) => !entry.started)
  return fresh ? { ...fresh, kind: lowest ? 'next' : 'first' } : null
}

// The lessons of a student by learning area: the started ones, then the next new one,
// and the rest behind a button. A grade has about 50 lessons.
export function lessonsByArea(entries) {
  const areas = new Map()
  for (const entry of entries) {
    const area = areas.get(entry.lesson.domain) ?? { domain: entry.lesson.domain, entries: [] }
    area.entries.push(entry)
    areas.set(entry.lesson.domain, area)
  }
  return [...areas.values()].map((area) => {
    const upNext = area.entries.find((entry) => !entry.started)
    const short = [...area.entries.filter((entry) => entry.started), ...(upNext ? [upNext] : [])]
    return { ...area, short, more: area.entries.length - short.length }
  })
}

// The last seven days with today at the end.
export function answersPerDay(times, now) {
  return Array.from({ length: WEEK }, (_, i) => {
    const day = new Date(startOfDay(now))
    day.setDate(day.getDate() - (WEEK - 1 - i))
    return { day: day.getTime(), count: times.filter((at) => startOfDay(at) === day.getTime()).length }
  })
}

// How many of the newest mistakes in a row are from this lesson.
export function mistakesInARow(mistakes, ref) {
  const other = mistakes.findIndex((mistake) => mistake.ref !== ref)
  return other < 0 ? mistakes.length : other
}

// ---- The class ----

const byName = (a, b) => a.name.localeCompare(b.name)

// The lowest numbers first, then the longest without practice, then who has not started.
function helpFirst(students) {
  const low = students.filter((s) => s.help === 'low').sort((a, b) => a.mastery - b.mastery || byName(a, b))
  const quiet = students.filter((s) => s.help === 'quiet').sort((a, b) => b.quietDays - a.quietDays || byName(a, b))
  const fresh = students.filter((s) => s.help === 'new').sort(byName)
  return [...low, ...quiet, ...fresh].slice(0, FIRST_MAX)
}

function hardestLessons(students, lessons) {
  const enough = Math.min(ENOUGH_STUDENTS, students.length)
  if (!enough) return []
  return lessons.flatMap((lesson, i) => {
    const scores = students.map((s) => s.entries[i]).filter((entry) => entry.started).map((entry) => entry.score)
    if (scores.length < enough) return []
    const average = scores.reduce((sum, score) => sum + score, 0) / scores.length
    return [{ lesson, average, pct: percent(average) }]
  }).sort((a, b) => a.average - b.average).slice(0, HARDEST_MAX)
}

export function classStats(students, lessons, now) {
  const all = students.map((student) => studentStats(student, lessons, now))
  const started = all.filter((s) => s.started)
  const mastery = started.length ? started.reduce((sum, s) => sum + s.mastery, 0) / started.length : 0
  return {
    students: all.sort((a, b) => a.pct - b.pct || byName(a, b)),
    started: started.length,
    pct: percent(mastery),
    active: all.filter((s) => s.quietDays !== null && s.quietDays < WEEK).length,
    needHelp: all.filter((s) => s.help).length,
    first: helpFirst(all),
    hardest: hardestLessons(started, lessons),
  }
}

const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

// show: 'all' | 'help' | 'ok'. The search finds "Niño" for "nino".
export function filterStudents(students, { show = 'all', query = '' } = {}) {
  const wanted = plain(query)
  return students.filter((s) => (show === 'all' || (show === 'help') === Boolean(s.help)) && plain(s.name).includes(wanted))
}

// Assignments with a date from today on that someone still has to finish.
export function dueSoon(assignments, now) {
  return assignments
    .filter(({ due, students, finished }) => due && daysUntil(due, now) >= 0 && finished < students)
    .sort((a, b) => a.due.localeCompare(b.due))
    .slice(0, DUE_MAX)
}
