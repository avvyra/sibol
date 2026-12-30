import test from 'node:test'
import assert from 'node:assert/strict'
import { appMotion, motionProfile, sectionDelay, springEasing, SPRING } from '../src/lib/motion.js'

test('reduced motion turns every animation off', () => {
  assert.equal(motionProfile('none', true).enabled, false)
  assert.equal(motionProfile('kalma', true).enabled, false)
})

test('kalma gets soft fades with no overshoot, stagger or squash-and-stretch', () => {
  const p = motionProfile('kalma')
  assert.equal(p.bounce, false)
  assert.equal(p.section.max, 0)
  assert.equal(p.pop.from, 1)
  assert.ok(!p.screen.easing.startsWith('linear('))
  assert.notEqual(p.screen.easing, SPRING)
})

test('other modes bounce on a sampled spring curve', () => {
  for (const mode of ['none', 'pakinig', 'hakbang']) {
    const p = motionProfile(mode)
    assert.equal(p.bounce, true)
    assert.ok(p.press.release.easing.startsWith('linear('))
    assert.ok(p.section.easing.startsWith('linear('))
  }
})

test('without CSS linear() support the cubic-bezier spring is used instead', () => {
  const p = motionProfile('none', false, false)
  assert.equal(p.press.release.easing, SPRING)
  assert.equal(p.section.easing, SPRING)
})

test('spring curve starts at 0, ends exactly at 1, overshoots once and stays smooth', () => {
  const s = springEasing(38, 0.3)
  const stops = s.easing.slice(7, -1).split(', ').map(Number)
  assert.equal(stops[0], 0)
  assert.equal(stops.at(-1), 1)
  assert.ok(s.peak > 1.2 && s.peak < 1.45, `peak ${s.peak}`)
  // Fine enough that no single sample jumps more than a fifth of the travel.
  for (let i = 1; i < stops.length; i++) assert.ok(Math.abs(stops[i] - stops[i - 1]) < 0.2)
  assert.ok(s.ms > 300 && s.ms < 700, `ms ${s.ms}`)
})

test('section stagger is capped so long screens settle quickly', () => {
  const p = motionProfile('none')
  assert.equal(sectionDelay(0, p), 70)
  assert.equal(sectionDelay(50, p), sectionDelay(p.section.max, p))
  assert.ok(sectionDelay(50, p) < 1000)
})

// ---- The student app: the motion table in design-accounts/README.md ----

test('app: a page change fades and rises 6px in 180ms', () => {
  for (const mode of ['none', 'pakinig', 'hakbang']) assert.deepEqual(appMotion(mode).page, { from: '0 6px', ms: 180 })
})

test('app: a button presses to 97% in 80ms and returns in 140ms without overshoot', () => {
  for (const mode of ['none', 'pakinig', 'hakbang']) {
    assert.deepEqual(appMotion(mode).press, { down: 0.97, downMs: 80, release: { ms: 140, easing: 'ease-out' } })
  }
})

test('app: setup steps come from the right, or from the left for Back; sheets rise 16px', () => {
  const p = appMotion('none')
  assert.deepEqual(p.step, { from: '12px 0', back: '-12px 0', ms: 200 })
  assert.deepEqual(p.sheet, { from: '0 16px', ms: 200 })
  assert.deepEqual(p.content, { from: '0 0', ms: 150 })
})

test('app: Calm only fades, and its buttons do not move', () => {
  const p = appMotion('kalma')
  assert.equal(p.enabled, true)
  assert.equal(p.press, null)
  for (const part of [p.page, p.step, p.sheet, p.content]) assert.equal(part.from, '0 0')
  assert.equal(p.step.back, '0 0')
  assert.equal(p.page.ms, 180)
})

test('app: reduced motion turns everything off in every mode', () => {
  for (const mode of ['none', 'kalma', 'pakinig', 'hakbang']) assert.deepEqual(appMotion(mode, true), { enabled: false })
})

test('the 3D class keeps its own springy profile', () => {
  const spring = (omega, zeta) => {
    const { ms, easing } = springEasing(omega, zeta)
    return { ms, easing }
  }
  assert.deepEqual(motionProfile('none'), {
    enabled: true,
    bounce: true,
    press: { down: 0.9, downMs: 90, release: spring(38, 0.3) },
    screen: { rise: '0 16px', from: 0.97, ...spring(22, 0.55) },
    section: { stagger: 50, max: 10, rise: '0 20px', from: 0.95, ...spring(22, 0.55) },
    pop: { from: 0.88, rise: '0 10px', ...spring(26, 0.48) },
    nav: spring(20, 0.62),
  })
})
