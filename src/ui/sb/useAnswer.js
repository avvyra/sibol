import { useState } from 'react'
import { createAnswer, NO_ANSWER } from './answerState.js'

// The learner's answer to the question on screen: { input, result } and the actions.
export function useAnswer() {
  const [state, setState] = useState(NO_ANSWER)
  const [{ choose, submit, clear }] = useState(() => createAnswer(setState))
  return { ...state, choose, submit, clear }
}
