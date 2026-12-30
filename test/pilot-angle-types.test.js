import assert from 'node:assert/strict'
import test from 'node:test'
import { getAllContent } from '../src/lib/content-catalog.js'
import { lessonTeaching } from '../src/lib/lesson-teaching.js'
import { feedbackFor } from '../src/lib/feedback.js'
import { bundledPool } from '../src/lib/question-session.js'
import { applyMode } from '../src/lib/tutor-modes.js'

const lesson = getAllContent().find((entry) => entry.ref === '4MG-Ia-1')
const kindOf = (degrees) => (degrees < 90 ? 'acute angle' : degrees > 90 ? 'obtuse angle' : 'right angle')

test('pilot lesson has enough distinct questions for a five-question session', () => {
  const pool = bundledPool([lesson])
  assert.ok(pool.length >= 10)
  for (const kind of ['acute angle', 'right angle', 'obtuse angle']) {
    assert.ok(pool.filter((item) => item.answer === kind).length >= 3, kind)
  }
})

test('pilot answers match the degrees and stay language-neutral', () => {
  for (const item of lesson.items) {
    assert.deepEqual(item.options, ['acute angle', 'right angle', 'obtuse angle'])
    const degrees = item.q.en.match(/(\d+)°/)
    if (degrees) assert.equal(item.answer, kindOf(Number(degrees[1])), item.q.en)
    const hour = item.q.en.match(/At (\d+):00/)
    if (hour) assert.equal(item.answer, kindOf(Number(hour[1]) * 30), item.q.en)
    for (const field of [item.q, item.solution]) {
      assert.notEqual(field.fil, field.en)
      assert.notEqual(field.taglish, field.en)
    }
  }
})

test('the worked example is not one of the scored questions', () => {
  const prompt = lessonTeaching(lesson).example.prompt.en
  assert.ok(lesson.items.every((item) => item.q.en !== prompt))
})

// A wrong pick gets a hint about that choice, so the retry is not just copying the answer.
test('every wrong choice has a hint that does not give the answer away', () => {
  for (const item of lesson.items) {
    for (const choice of item.options.filter((option) => option !== item.answer)) {
      const hint = lesson.choice_hints?.[choice]
      for (const lang of ['en', 'fil', 'taglish']) {
        assert.ok(hint?.[lang], `${choice}/${lang}`)
        assert.doesNotMatch(hint[lang], new RegExp(item.answer, 'i'), `${choice}/${lang}`)
        const solution = item.solution[lang]
        assert.equal(feedbackFor({ ...item, solution }, false, lang, 0, hint[lang]).body, hint[lang])
      }
    }
  }
})

test('feedback without a hint still shows the worked explanation', () => {
  const item = { answer: 'right angle', solution: 'It is exactly 90°.' }
  assert.equal(feedbackFor(item, false, 'en').body, item.solution)
  assert.equal(feedbackFor(item, false, 'en', 0, '').body, item.solution)
  assert.equal(feedbackFor(item, true, 'en', 0, 'a hint').body, '')
})

// BUG-001: offline help answered with a generic study tip.
test('offline help defines all three angle types in every language and mode', () => {
  const { explanation } = lessonTeaching(lesson)
  for (const lang of ['en', 'fil', 'taglish']) {
    for (const mode of ['standard', 'kalma', 'pakinig', 'hakbang']) {
      const reply = applyMode(mode, lang, explanation[lang])
      for (const word of ['right', 'acute', 'obtuse']) assert.match(reply, new RegExp(word, 'i'), `${lang}/${mode}: ${word}`)
    }
  }
})
