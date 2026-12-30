import test from 'node:test'
import assert from 'node:assert/strict'
import { daysUntil } from '../src/lib/assignments.js'
import { answersPerDay, classStats, daysSince, dueSoon, filterStudents, firstName, lessonsByArea, mistakesInARow } from '../src/lib/class-stats.js'

// Fictional students. The numbers follow the rules in design-accounts/README.md.

const LESSONS = ['A', 'B', 'C', 'D', 'E'].map((ref, i) => ({ ref, domain: i < 3 ? 'Shapes' : 'Numbers' }))
const NOW = new Date(2027, 0, 13, 9, 30).getTime() // Wednesday morning
const daysAgo = (days, hour = 8) => new Date(2027, 0, 13 - days, hour).getTime()

let made = 0
function student(name, mastery = {}, days = 0) {
  const at = days === null ? null : daysAgo(days)
  return { id: `s${++made}`, name, mastery, lastAnswerAt: at, lastActive: at }
}
const stats = (...students) => classStats(students, LESSONS, NOW)
const one = (...args) => stats(student(...args)).students[0]
const names = (students) => students.map(({ name }) => name)

test('average mastery counts started lessons only', () => {
  assert.equal(one('Ana', { A: 0.8, B: 0.4 }).pct, 60)
  assert.equal(one('Ana', { A: 0.8, B: 0.4 }).started, 2)
})

test('a lesson with only wrong answers is started, at 0%', () => {
  const ana = one('Ana', { A: 0 })
  assert.equal(ana.started, 1)
  assert.equal(ana.help, 'low')
  assert.equal(ana.lowest.lesson.ref, 'A')
})

test('lessons of another grade do not count', () => {
  const ana = one('Ana', { A: 0.8, '5MG-1': 0.1 })
  assert.equal(ana.pct, 80)
  assert.equal(ana.started, 1)
  assert.equal(one('Ben', { '5MG-1': 0.9 }).help, 'new')
})

test('class mastery is the average of the students who have started', () => {
  const all = stats(student('Ana', { A: 0.9, B: 0.7 }), student('Ben', { A: 0.3 }), student('Jun', {}, null))
  assert.equal(all.pct, 55) // (80 + 30) / 2, and not the average of three lessons
  assert.equal(all.started, 2)
})

test('a class without students, and one where nobody has started', () => {
  const empty = stats()
  assert.deepEqual([empty.pct, empty.active, empty.needHelp, empty.first, empty.hardest], [0, 0, 0, [], []])
  const waiting = stats(student('Jun', {}, null))
  assert.deepEqual([waiting.pct, waiting.started, waiting.active, waiting.needHelp], [0, 0, 0, 1])
  assert.deepEqual(waiting.hardest, [])
})

test('needs help: below 40%, no answer for 7 days, or no lesson started', () => {
  assert.equal(one('Ana', { A: 0.39 }).help, 'low')
  assert.equal(one('Ana', { A: 0.4 }).help, null)
  assert.equal(one('Ana', { A: 0.9 }, 6).help, null)
  assert.equal(one('Ana', { A: 0.9 }, 7).help, 'quiet')
  assert.equal(one('Ana', {}, null).help, 'new')
})

test('the 40% limit uses the number on the screen', () => {
  const ana = one('Ana', { A: 0.396 })
  assert.equal(ana.pct, 40)
  assert.equal(ana.help, null)
})

test('"Needs help" and "On track" together are always "All"', () => {
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (const size of [0, 1, 12, 45]) {
    const students = Array.from({ length: size }, (_, i) => {
      const mastery = Object.fromEntries(LESSONS.filter(() => random() < 0.5).map(({ ref }) => [ref, random()]))
      return student(`Student ${i}`, mastery, random() < 0.2 ? null : Math.floor(random() * 12))
    })
    const all = classStats(students, LESSONS, NOW)
    const help = filterStudents(all.students, { show: 'help' })
    const ok = filterStudents(all.students, { show: 'ok' })
    assert.equal(help.length, all.needHelp)
    assert.deepEqual([...help, ...ok].map(({ id }) => id).sort(), all.students.map(({ id }) => id).sort())
  }
})

test('active this week is the opposite of 7 days without an answer', () => {
  const all = stats(student('Ana', { A: 1 }, 0), student('Ben', { A: 1 }, 6), student('Dino', { A: 1 }, 7), student('Jun', {}, null))
  assert.equal(all.active, 2)
})

test('the list starts with the lowest mastery, then by name', () => {
  assert.deepEqual(names(stats(student('Leo', { A: 0.6 }), student('Ana', { A: 0.9 }), student('Franco', { A: 0.6 }), student('Jun', {}, null)).students), ['Jun', 'Franco', 'Leo', 'Ana'])
})

test('help first: lowest mastery, then longest without practice, then not started, at most three', () => {
  const dino = student('Dino', { A: 0.55 }, 9)
  const ben = student('Ben', { A: 0.3 }, 1)
  const jun = student('Jun', {}, null)
  assert.deepEqual(names(stats(jun, dino, ben, student('Ana', { A: 0.9 })).first), ['Ben', 'Dino', 'Jun'])
  assert.deepEqual(names(stats(jun, dino, ben, student('Gia', { A: 0.1 }), student('Kim', { A: 0.8 }, 20)).first), ['Gia', 'Ben', 'Kim'])
})

test('hardest for the class needs four students', () => {
  const four = [0.2, 0.4, 0.6, 0.8].map((A, i) => student(`S${i}`, { A, ...(i < 3 ? { B: 0.1 } : {}) }))
  assert.deepEqual(stats(...four).hardest.map(({ lesson, pct }) => [lesson.ref, pct]), [['A', 50]])
})

test('hardest for the class needs everyone when fewer than four have started', () => {
  const all = stats(student('Ana', { A: 0.8, B: 0.2 }), student('Ben', { A: 0.6 }), student('Jun', {}, null))
  assert.deepEqual(all.hardest.map(({ lesson, pct }) => [lesson.ref, pct]), [['A', 70]])
})

test('hardest for the class: the lowest four, lowest first', () => {
  const all = stats(student('Ana', { A: 0.9, B: 0.3, C: 0.5, D: 0.1, E: 0.7 }))
  assert.deepEqual(all.hardest.map(({ lesson }) => lesson.ref), ['D', 'B', 'C', 'E'])
})

test('the suggested lesson: lowest started, else the first, else the next new one', () => {
  const next = (mastery) => { const n = one('Ana', mastery).next; return n && [n.lesson.ref, n.kind] }
  assert.deepEqual(next({ C: 0.2, A: 0.5 }), ['C', 'lowest'])
  assert.deepEqual(next({}), ['A', 'first'])
  assert.deepEqual(next({ A: 1 }), ['B', 'next'])
  assert.equal(next({ A: 1, B: 1, C: 1, D: 1, E: 1 }), null)
})

test('days are calendar days', () => {
  assert.equal(daysSince(daysAgo(0, 0), NOW), 0)
  assert.equal(daysSince(daysAgo(1, 23), NOW), 1) // ten hours ago, but yesterday
  assert.equal(daysSince(NOW + 60_000, NOW), 0) // a device clock that is ahead
  assert.equal(daysSince(null, NOW), null)
  assert.equal(daysUntil('2027-01-13', NOW), 0)
  assert.equal(daysUntil('2027-01-15', NOW), 2)
  assert.equal(daysUntil('2027-01-12', NOW), -1)
})

test('progress without shared answers uses the last sharing', () => {
  const ana = { ...student('Ana', { A: 0.8 }, 3), lastAnswerAt: null }
  assert.equal(stats(ana).students[0].quietDays, 3)
})

test('answers per day covers seven days and ends today', () => {
  const days = answersPerDay([daysAgo(0), daysAgo(1, 0), daysAgo(1, 23), daysAgo(6), daysAgo(7)], NOW)
  assert.deepEqual(days.map(({ count }) => count), [1, 0, 0, 0, 0, 2, 1])
  assert.equal(new Date(days[6].day).getDay(), 3)
})

test('lessons by area: started ones and the next new one, the rest behind a button', () => {
  const areas = lessonsByArea(one('Ana', { B: 0.5 }).entries)
  assert.deepEqual(areas.map(({ domain, short, more }) => [domain, short.map(({ lesson }) => lesson.ref).join(''), more]), [['Shapes', 'BA', 1], ['Numbers', 'D', 1]])
})

test('the search ignores capitals and accents', () => {
  const { students } = stats(student('Niño Peña', { A: 0.9 }), student('Ana Santos', { A: 0.9 }))
  assert.deepEqual(names(filterStudents(students, { query: ' NINO ' })), ['Niño Peña'])
  assert.deepEqual(names(filterStudents(students, { query: 'pena', show: 'help' })), [])
  assert.equal(filterStudents(students, { query: '.*' }).length, 0)
})

test('due soon leaves out dates that passed, no date, and finished work', () => {
  const list = [
    { id: 1, due: '2027-01-18', students: 2, finished: 0 },
    { id: 2, due: '2027-01-12', students: 2, finished: 0 },
    { id: 3, due: null, students: 2, finished: 0 },
    { id: 4, due: '2027-01-14', students: 1, finished: 1 },
    { id: 5, due: '2027-01-13', students: 1, finished: 0 },
  ]
  assert.deepEqual(dueSoon(list, NOW).map(({ id }) => id), [5, 1])
})

test('mistakes in a row, and first names', () => {
  assert.equal(mistakesInARow([{ ref: 'A' }, { ref: 'A' }, { ref: 'B' }, { ref: 'A' }], 'A'), 2)
  assert.equal(mistakesInARow([], 'A'), 0)
  assert.equal(firstName('  Maria Clara Santos '), 'Maria')
})
