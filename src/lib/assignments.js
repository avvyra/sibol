// Lessons that a teacher assigned. The student's card and the teacher's dashboard use the
// same rules. The laptop checks them again (api/classroom.js).

import { isLessonStarted } from './progress.js'

export const DONE_AT = 70 // percent, as on the laptop
export const NOTE_MAX = 80 // characters

const DAY_MS = 86_400_000
const DATE_LANG = { en: 'en-PH', fil: 'fil-PH', taglish: 'en-PH' }

const percent = (score) => Math.round((score ?? 0) * 100)

export const isDone = (score) => percent(score) >= DONE_AT

// ---- Due dates. A date without a time, 'YYYY-MM-DD'. ----

const startOfDay = (time) => new Date(time).setHours(0, 0, 0, 0)

function dayOf(due) {
  const [year, month, day] = due.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function dateOf(time) {
  const date = new Date(time)
  const two = (number) => String(number).padStart(2, '0')
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}

// Negative when the date has passed.
export const daysUntil = (due, now) => Math.round((dayOf(due).getTime() - startOfDay(now)) / DAY_MS)

// The next Friday (5) or Monday (1). Never today: that is not much time for a lesson.
export function nextWeekday(weekday, now) {
  const date = new Date(startOfDay(now))
  do date.setDate(date.getDate() + 1)
  while (date.getDay() !== weekday)
  return dateOf(date)
}

// "today", "tomorrow", "Friday", or "Jan 18" when it is a week away or has passed.
export function dayName(tt, lang, due, now) {
  const days = daysUntil(due, now)
  if (days === 0) return tt('dash.day.today')
  if (days === 1) return tt('dash.day.tomorrow')
  return dayOf(due).toLocaleDateString(DATE_LANG[lang], days > 1 && days < 7 ? { weekday: 'long' } : { month: 'short', day: 'numeric' })
}

// ---- The student's own ----

// What the card on Lessons shows: work to do first, by due date as the laptop sent it,
// then what is finished. `mastery` is the one on this device, so finishing a lesson shows
// at once, also far from the laptop.
export function myAssignments(assignments, lessons, mastery) {
  const list = assignments.flatMap((one) => {
    const lesson = lessons.find(({ ref }) => ref === one.ref)
    const score = mastery[one.ref] ?? 0
    return lesson ? [{ ...one, lesson, percent: percent(score), done: isDone(score) }] : []
  })
  return [...list.filter(({ done }) => !done), ...list.filter(({ done }) => done)]
}

// ---- The teacher's ----

const scoreIn = (student, ref) => student.entries.find(({ lesson }) => lesson.ref === ref)?.score ?? 0

// Whether assigning would give nobody anything new. The same rule as on the laptop.
// studentId: null is the whole class. students: those of classStats().
export function isAssigned(assignments, ref, studentId, students) {
  const open = assignments.filter((one) => one.ref === ref)
  const forClass = open.some((one) => one.studentId === null)
  const unfinished = students.filter((student) => (studentId === null || student.id === studentId) && !isDone(scoreIn(student, ref)))
  if (!unfinished.length) return forClass && !students.length
  return forClass || unfinished.every(({ id }) => open.some((one) => one.studentId === id))
}

// The lessons in the Guide panel. For a student: the started ones from the lowest up, then
// the new ones in teaching order. For the class: its hardest ones, then the others.
export function lessonChoices(lessons, { student = null, hardest = [] }) {
  if (student) {
    const started = student.entries.filter(({ answered, score }) => isLessonStarted(answered, score)).sort((a, b) => a.score - b.score)
    return [...started, ...student.entries.filter((entry) => !started.includes(entry))]
  }
  const first = hardest.map(({ lesson }) => lesson)
  return [...first, ...lessons.filter((lesson) => !first.includes(lesson))].map((lesson) => ({ lesson }))
}
