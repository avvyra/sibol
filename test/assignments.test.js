import test from 'node:test'
import assert from 'node:assert/strict'
import { dateOf, dayName, daysUntil, isAssigned, isDone, lessonChoices, myAssignments, nextWeekday } from '../src/lib/assignments.js'
import { classStats } from '../src/lib/class-stats.js'

const lessons = ['A', 'B', 'C', 'D'].map((ref) => ({ ref, domain: 'Number & Algebra' }))
const NOW = new Date(2027, 0, 13, 9).getTime() // a Wednesday
const student = (id, mastery) => ({ id, name: `Student ${id}`, mastery, lastActive: NOW, lastAnswerAt: NOW })
const statsOf = (...list) => classStats(list, lessons, NOW)
const refs = (list) => list.map(({ lesson }) => lesson.ref)

test('70% on the screen finishes a lesson', () => {
  assert.deepEqual([0.69, 0.694, 0.695, 0.7, 1, undefined].map(isDone), [false, false, true, true, true, false])
})

test('next Friday and Monday are after today, also over a new year', () => {
  const on = (year, month, day) => new Date(year, month - 1, day, 23, 30).getTime()
  assert.equal(nextWeekday(5, NOW), '2027-01-15')
  assert.equal(nextWeekday(1, NOW), '2027-01-18')
  assert.equal(nextWeekday(5, on(2027, 1, 15)), '2027-01-22') // on a Friday
  assert.equal(nextWeekday(1, on(2026, 12, 30)), '2027-01-04')
  assert.equal(dateOf(on(2027, 3, 5)), '2027-03-05')
})

test('a due day is a word when it is near, and a date when it is far or has passed', () => {
  const tt = (key) => key
  const day = (due) => dayName(tt, 'en', due, NOW)
  assert.equal(day('2027-01-13'), 'dash.day.today')
  assert.equal(day('2027-01-14'), 'dash.day.tomorrow')
  assert.equal(day('2027-01-15'), 'Friday')
  assert.equal(day('2027-01-20'), 'Jan 20') // "Wednesday" would mean today
  assert.equal(day('2027-01-11'), 'Jan 11')
  assert.equal(daysUntil('2027-01-11', NOW), -2)
})

test('the student sees open work first, in the order of the laptop, then finished work', () => {
  const sent = [{ id: 1, ref: 'A' }, { id: 2, ref: 'B' }, { id: 3, ref: 'C' }, { id: 4, ref: 'gone' }]
  const list = myAssignments(sent, lessons, { A: 0.7, C: 0.35 })
  assert.deepEqual(list.map(({ id, percent, done }) => [id, percent, done]), [[2, 0, false], [3, 35, false], [1, 70, true]])
  assert.deepEqual(myAssignments([], lessons, {}), [])
})

test('already assigned: the same unfinished lesson is not given twice', () => {
  const { students } = statsOf(student('ana', { A: 0.2, B: 0.9 }), student('ben', { A: 0.4 }))
  const forAna = [{ ref: 'A', studentId: 'ana' }]
  assert.equal(isAssigned(forAna, 'A', 'ana', students), true)
  assert.equal(isAssigned(forAna, 'A', 'ben', students), false)
  assert.equal(isAssigned(forAna, 'A', null, students), false) // Ben gets something new
  assert.equal(isAssigned(forAna, 'B', 'ana', students), false)
  assert.equal(isAssigned([...forAna, { ref: 'A', studentId: 'ben' }], 'A', null, students), true)

  const forClass = [{ ref: 'A', studentId: null }]
  assert.equal(isAssigned(forClass, 'A', 'ben', students), true)
  assert.equal(isAssigned(forClass, 'A', null, students), true)
  // Finished work may be given again.
  assert.equal(isAssigned([{ ref: 'B', studentId: 'ana' }], 'B', 'ana', students), false)
  // A class without students.
  assert.equal(isAssigned(forClass, 'A', null, []), true)
  assert.equal(isAssigned([], 'A', null, []), false)
})

test('the panel starts with the lowest lesson of a student, or the hardest of the class', () => {
  const stats = statsOf(student('ana', { C: 0.2, A: 0.6 }), student('ben', { C: 0.1, A: 0.5 }), student('new', {}))
  const [ana, fresh] = ['ana', 'new'].map((id) => stats.students.find((one) => one.id === id))
  assert.deepEqual(refs(lessonChoices(lessons, { student: ana })), ['C', 'A', 'B', 'D'])
  assert.deepEqual(refs(lessonChoices(lessons, { student: fresh })), ['A', 'B', 'C', 'D'])
  assert.deepEqual(refs(lessonChoices(lessons, { hardest: stats.hardest })), ['C', 'A', 'B', 'D'])
})
