import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { answerKeyboard, arrowTarget, createAnswer, NO_ANSWER } from '../src/ui/sb/answerState.js'
import { parseStatementQuestion } from '../src/screens/statement-question.js'
import { checkAnswer } from '../src/lib/check.js'
import { localizeChoice, t } from '../src/lib/i18n.js'

const items = [4, 5, 6].flatMap((grade) =>
  JSON.parse(readFileSync(new URL(`../src/curriculum/grade${grade}.json`, import.meta.url), 'utf8')).flatMap((c) => c.items))
const door = { answer: 'rectangle', options: ['square', 'rectangle', 'triangle', 'circle'] }

// An answer with the real checker, counting how often it runs.
function setup(item = door) {
  let checks = 0
  const answer = createAnswer()
  const submit = () => answer.submit((value) => {
    checks += 1
    return checkAnswer(item, value)
  })
  return { answer, submit, checks: () => checks }
}

test('selecting an option does not submit it', () => {
  const { answer, checks } = setup()
  answer.choose('rectangle')
  assert.deepEqual(answer.state, { input: 'rectangle', result: null })
  assert.equal(checks(), 0)
})

test('the choice can change until it is submitted, and the last one counts', () => {
  const { answer, submit, checks } = setup()
  for (const option of ['square', 'circle', 'triangle', 'rectangle']) answer.choose(option)
  assert.equal(checks(), 0)
  assert.equal(submit(), true)
  assert.equal(answer.state.input, 'rectangle')
})

test('a double tap submits once, and the answer is then locked', () => {
  const { answer, submit, checks } = setup()
  answer.choose('square')
  assert.equal(submit(), false)
  assert.equal(submit(), null)
  assert.equal(checks(), 1)
  answer.choose('rectangle')
  assert.deepEqual(answer.state, { input: 'square', result: false })
})

test('nothing is submitted while the answer is empty', () => {
  const { answer, submit, checks } = setup()
  assert.equal(submit(), null)
  answer.choose('   ')
  assert.equal(submit(), null)
  assert.equal(checks(), 0)
})

test('try again clears the choice and unlocks the options', () => {
  const { answer, submit, checks } = setup()
  answer.choose('square')
  submit()
  answer.clear()
  assert.deepEqual(answer.state, NO_ANSWER)
  answer.choose('rectangle')
  assert.equal(submit(), true)
  assert.equal(checks(), 2)
})

test('arrow keys move between options and wrap around', () => {
  assert.equal(arrowTarget('ArrowDown', 0, 4), 1)
  assert.equal(arrowTarget('ArrowRight', 3, 4), 0)
  assert.equal(arrowTarget('ArrowUp', 0, 4), 3)
  assert.equal(arrowTarget('ArrowLeft', 2, 4), 1)
  assert.equal(arrowTarget('Enter', 1, 4), null)
})

test('the number pad appears only when it can type the answer', () => {
  for (const answer of ['26', '0.06', '1,205', '₱61.25', '45%']) assert.equal(answerKeyboard(answer).inputMode, 'decimal', answer)
  for (const answer of ['1 9/10', '14:00', '26 m', '2/5, 4/5, 4/5', '-3', '1 2']) assert.equal(answerKeyboard(answer).inputMode, 'text', answer)
})

test('True or False questions keep the whole question and the proposed answer', () => {
  const statements = items.filter((item) => item.type === 'true_false')
  assert.ok(statements.length > 100)
  for (const { q } of statements) {
    const parsed = parseStatementQuestion(q.en)
    assert.ok(parsed, q.en)
    assert.equal(`Is this solution correct? ${parsed.question} Proposed answer: ${parsed.answer}`, q.en)
  }
  assert.equal(parseStatementQuestion('What is 2 + 2?'), null)
})

test('a translated choice never gives the answer away', () => {
  for (const lang of ['fil', 'taglish']) {
    for (const { options, answer } of items) {
      if (!options) continue
      const translated = options.filter((option) => localizeChoice(option, lang) !== option)
      assert.ok(options.length === translated.length || translated.length !== 1 || translated[0] !== answer, `${lang}: ${options}`)
    }
  }
})

test('the submit button has one label in each language', () => {
  assert.equal(t('common.submitAnswer', 'en'), 'Submit Answer')
  assert.equal(t('common.submitAnswer', 'fil'), 'Isumite ang Sagot')
  assert.equal(t('common.submitAnswer', 'taglish'), 'I-submit ang Sagot')
})
