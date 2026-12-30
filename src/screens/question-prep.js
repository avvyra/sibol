import { get, set } from 'idb-keyval'
import { prepareQuestionSession } from '../lib/question-session.js'

// Prepares questions in a way the learner can cancel. `ready` gives the session, or
// null once cancelled. Cancelling stops the request to the question server and saves
// nothing, so no question is marked as used. Mastery is never written here.
export function startQuestionSession(options, { prepare = prepareQuestionSession, store = { get, set }, fetchImpl = globalThis.fetch } = {}) {
  const cancelled = new AbortController()
  const { signal } = cancelled

  // The caller's own time limit still applies; either one stops the request.
  const stoppableFetch = (url, init = {}) => {
    const request = new AbortController()
    for (const source of [signal, init.signal]) {
      if (source?.aborted) request.abort()
      else source?.addEventListener('abort', () => request.abort(), { once: true })
    }
    return fetchImpl(url, { ...init, signal: request.signal })
  }

  const ready = prepare({
    ...options,
    fetchImpl: stoppableFetch,
    store: {
      get: (key) => store.get(key),
      set: async (key, value) => {
        if (!signal.aborted) await store.set(key, value)
      },
    },
  }).then(
    (session) => (signal.aborted ? null : session),
    (error) => {
      if (signal.aborted) return null
      throw error
    },
  )
  return { ready, cancel: () => cancelled.abort() }
}
