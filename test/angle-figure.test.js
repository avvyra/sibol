import assert from 'node:assert/strict'
import test from 'node:test'
import { angleShape, clockShape } from '../src/lib/angle-figure.js'
import { getAllContent } from '../src/lib/content-catalog.js'
import { bundledPool } from '../src/lib/question-session.js'

const lesson = getAllContent().find((entry) => entry.ref === '4MG-Ia-1')

// The angle between two ends seen from the vertex at 0,0.
const between = ([ax, ay], [bx, by]) => (Math.acos((ax * bx + ay * by) / Math.hypot(ax, ay) / Math.hypot(bx, by)) * 180) / Math.PI

test('a drawn angle has the size it was asked for, at any turn, inside its frame', () => {
  for (const degrees of [20, 45, 85, 90, 95, 120, 135, 175]) {
    for (const turn of [0, 35, 115, 200, 245, 310]) {
      const { ends, viewBox } = angleShape(degrees, turn)
      assert.ok(Math.abs(between(...ends) - degrees) < 0.01, `${degrees} at ${turn}`)
      const [left, top, width, height] = viewBox.split(' ').map(Number)
      for (const [x, y] of [[0, 0], ...ends]) {
        assert.ok(x > left && x < left + width && y > top && y < top + height, `${degrees} at ${turn} is cut off`)
      }
    }
  }
})

test('clock hands make 30 degrees for every hour', () => {
  for (const hour of [1, 2, 3, 4, 5]) {
    const { hourEnd, minuteEnd } = clockShape(hour)
    assert.ok(Math.abs(between(hourEnd, minuteEnd) - hour * 30) < 0.01, `${hour}:00`)
    assert.ok(hourEnd[0] > 0, 'the hour hand is on the right half of the clock')
  }
})

test('every pilot drawing matches its question', () => {
  for (const item of lesson.items) {
    const degrees = item.q.en.match(/(\d+)°/)
    const hour = item.q.en.match(/At (\d+):00/)
    if (degrees) assert.equal(item.figure.angle, Number(degrees[1]), item.q.en)
    else if (hour) assert.equal(item.figure.clock, Number(hour[1]), item.q.en)
    else {
      assert.equal(item.answer, 'right angle', item.q.en)
      assert.ok(item.q.en.includes(item.figure.object), item.q.en)
    }
  }
  assert.equal(lesson.worked_example_figure.angle, 45)
})

test('direction does not give the answer away', () => {
  const turns = lesson.items.filter((item) => item.figure.angle).map((item) => item.figure.turn)
  assert.equal(new Set(turns).size, turns.length)
  assert.ok(turns.every((turn) => turn % 90 !== 0), 'no angle lies flat or upright')
})

test('practice questions keep their drawing', () => {
  assert.ok(bundledPool([lesson]).every((question) => question.figure))
})
