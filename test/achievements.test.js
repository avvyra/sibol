import test from 'node:test'
import assert from 'node:assert/strict'
import { hasPerfectQuiz } from '../src/lib/achievements.js'

const refs = new Set(['4MG-Ia-1'])
const answer = (quiz, q, correct = true) => ({ quiz, q, correct, ref: '4MG-Ia-1' })
const five = (quiz) => [1, 2, 3, 4, 5].map((n) => answer(quiz, `Q${n}`))
// history.js keeps the newest answer first.
const unlocked = (answers) => hasPerfectQuiz([...answers].reverse(), refs)

test('five questions right the first time is a perfect quiz', () => {
  assert.equal(unlocked(five(1)), true)
})

test('a retried question does not make the quiz perfect', () => {
  assert.equal(unlocked([answer(1, 'Q1', false), ...five(1)]), false)
})

test('answers from the next quiz do not complete an imperfect one', () => {
  assert.equal(unlocked([answer(1, 'Q1', false), ...five(1), answer(2, 'Q1')]), false)
})

test('a later perfect quiz still counts after a miss', () => {
  assert.equal(unlocked([answer(1, 'Q1', false), ...five(1), ...five(2)]), true)
})

test('answering one question again does not fill a quiz', () => {
  assert.equal(unlocked([1, 2, 3, 4, 5].map(() => answer(1, 'Q1'))), false)
})

test('answers without a quiz, or from another grade, do not count', () => {
  assert.equal(unlocked(five(undefined)), false)
  assert.equal(unlocked(five(1).map((a) => ({ ...a, ref: '5MG-Ia-1' }))), false)
})
