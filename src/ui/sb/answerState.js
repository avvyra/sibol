// One answer, from picking to checking. Choosing never checks anything; submit()
// checks once, and the answer stays locked until clear(). It keeps its own state, so
// a second tap that arrives before the screen has updated is ignored too.
export const NO_ANSWER = { input: '', result: null }

export function createAnswer(onChange = () => {}) {
  let state = NO_ANSWER
  const update = (next) => {
    state = next
    onChange(next)
  }
  return {
    get state() {
      return state
    },
    choose(input) {
      if (state.result === null) update({ ...state, input })
    },
    // Returns true or false, or null when there was nothing to check.
    submit(check) {
      if (state.result !== null || !state.input.trim()) return null
      const result = check(state.input)
      update({ ...state, result })
      return result
    },
    clear() {
      update(NO_ANSWER)
    },
  }
}

// The option an arrow key moves to; the ends join up. null for any other key.
export function arrowTarget(key, index, count) {
  const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[key]
  return step && count ? (index + step + count) % count : null
}

// The number pad of a phone has no slash, space, colon or letters, so answers such as
// "1 9/10" or "14:00" need the full keyboard. checkAnswer ignores ₱ $ % and commas.
export function answerKeyboard(answer) {
  if (/^[\d.]+$/.test(String(answer ?? '').replace(/[₱$,%\s]/g, '')) && !/\d\s+\d/.test(String(answer))) {
    return { inputMode: 'decimal', pattern: '[0-9.]*' }
  }
  return { inputMode: 'text', autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false }
}
