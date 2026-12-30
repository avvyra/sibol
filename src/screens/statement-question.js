// The curriculum writes True or False questions as one line: "Is this solution
// correct? <question> Proposed answer: <answer>". This splits the line and leaves
// both parts whole. null for any other question.
export function parseStatementQuestion(text) {
  const match = String(text ?? '').match(/^Is this (?:solution|statement) correct\?\s+(.+?)\s+Proposed answer:\s+(.+)$/s)
  return match && { question: match[1], answer: match[2] }
}
