import test from 'node:test'
import assert from 'node:assert/strict'
import { startQuestionSession } from '../src/screens/question-prep.js'

const competencies = [{ ref: 'A', domain: 'Number', competency: 'Add', items: [{ q: '1 + 1 = ?', answer: '2', type: 'numeric', solution: '2' }] }]
const options = { grade: 4, mode: 'quiz', scope: { key: 'lesson:A', refs: ['A'] }, count: 1, language: 'en', competencies }

function memoryStore() {
  const saved = new Map()
  return { saved, get: async (key) => saved.get(key), set: async (key, value) => { saved.set(key, value) } }
}

test('without cancelling, the session is prepared as before', async () => {
  const store = memoryStore()
  const session = await startQuestionSession({ ...options, connectivity: false }, { store }).ready
  assert.equal(session.questions.length, 1)
  assert.equal(store.saved.size, 1)
})

test('cancelling stops a slow request, opens nothing and saves nothing', async () => {
  const store = memoryStore()
  let asked
  const waiting = new Promise((resolve) => { asked = resolve })
  let stopped = false
  const fetchImpl = (url, { signal }) => {
    if (url.endsWith('/api/ping')) return Promise.resolve({ ok: true })
    asked()
    return new Promise((_, reject) => signal.addEventListener('abort', () => {
      stopped = true
      reject(new Error('aborted'))
    }))
  }
  const preparing = startQuestionSession({ ...options, connectivity: true }, { store, fetchImpl })
  await waiting
  preparing.cancel()
  assert.equal(await preparing.ready, null)
  assert.equal(stopped, true)
  assert.equal(store.saved.size, 0)
})

test('a failure still reaches the screen, unless it was cancelled', async () => {
  const prepare = async () => { throw new Error('storage full') }
  await assert.rejects(startQuestionSession(options, { prepare, store: memoryStore() }).ready, /storage full/)
  const preparing = startQuestionSession(options, { prepare, store: memoryStore() })
  preparing.cancel()
  assert.equal(await preparing.ready, null)
})
