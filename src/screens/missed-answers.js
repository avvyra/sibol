// What a finished class shows for review. A learner tries a question again until it is
// right, so a question counts as missed when its first answer was wrong.
// answers: [{ n, q, your, answer, correct, solution }] in the order they were given.
export function missedAnswers(answers = []) {
  const first = new Map()
  answers.forEach((entry) => {
    if (!first.has(entry.n)) first.set(entry.n, entry)
  })
  return [...first.values()].filter((entry) => !entry.correct)
}

// '' when a solution only repeats the answer ("Answer: 26"), which explains nothing.
export function realExplanation(solution, answer) {
  const bare = (text) => String(text ?? '').replace(/\*\*/g, '').trim().replace(/\.$/, '').toLowerCase()
  const said = bare(bare(solution).replace(/^(?:correct answer|answer|tamang sagot|sagot)\s*:\s*/, ''))
  return !said || said === bare(answer) ? '' : solution
}
