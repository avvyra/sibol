import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { buddyArt } from '../src/ui/sb/buddyArt.js'

const POSES = ['wave', 'point', 'read', 'write', 'geometry', 'idea', 'celebrate', 'listen', 'steps', 'idle', 'play']

test('Standard mode shows the pose that was asked for, moving', () => {
  assert.equal(buddyArt('wave'), 'wave')
  assert.equal(buddyArt('celebrate', { mode: 'none' }), 'celebrate')
})

test('Calm always shows the resting Gabo, without movement', () => {
  for (const pose of POSES) {
    for (const still of [true, false]) {
      assert.equal(buddyArt(pose, { mode: 'kalma', still }), 'calm-still')
    }
  }
})

test('question screens and reduced motion never get a moving picture', () => {
  for (const mode of ['none', 'kalma', 'pakinig', 'hakbang']) {
    for (const pose of POSES) {
      assert.match(buddyArt(pose, { mode, still: true }), /-still$|^play$/)
      assert.match(buddyArt(pose, { mode, reducedMotion: true }), /-still$|^play$/)
    }
  }
})

test('Listen and Step by Step replace greeting poses, not poses with a meaning', () => {
  assert.equal(buddyArt('wave', { mode: 'pakinig' }), 'listen')
  assert.equal(buddyArt('write', { mode: 'hakbang' }), 'steps')
  assert.equal(buddyArt('wave', { mode: 'pakinig', reducedMotion: true }), 'listen-still')
  assert.equal(buddyArt('celebrate', { mode: 'pakinig' }), 'celebrate')
  assert.equal(buddyArt('idea', { mode: 'hakbang' }), 'idea')
})

test('a question screen keeps its own pose in Listen and Step by Step', () => {
  assert.equal(buddyArt('read', { mode: 'pakinig', still: true }), 'read-still')
  assert.equal(buddyArt('idle', { mode: 'hakbang', still: true }), 'idle-still')
})

test('every picture imported by SbBuddy exists', () => {
  const source = readFileSync(new URL('../src/ui/sb/Buddy.jsx', import.meta.url), 'utf8')
  const files = [...source.matchAll(/from '(\.\.\/\.\.\/assets\/[^']+)'/g)].map(([, path]) => path)
  assert.ok(files.length > 15)
  for (const path of files) assert.ok(existsSync(new URL(path, new URL('../src/ui/sb/', import.meta.url))), path)
})
