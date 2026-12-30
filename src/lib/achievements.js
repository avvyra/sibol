// "Get a perfect score on one quiz." A class quiz is perfect when all its questions were
// answered and no answer was wrong, retries included. Each class answer carries the id of
// its quiz (`quiz`); games and answers saved without one do not count.
const QUIZ_LENGTH = 5

export function hasPerfectQuiz(history, currentRefs) {
  const asked = new Map() // quiz id -> different questions answered
  const missed = new Set()
  for (const { quiz, ref, q, correct } of history) {
    if (!quiz || !currentRefs.has(ref)) continue
    if (!correct) missed.add(quiz)
    asked.set(quiz, (asked.get(quiz) ?? new Set()).add(q))
  }
  return [...asked].some(([quiz, questions]) => !missed.has(quiz) && questions.size >= QUIZ_LENGTH)
}
