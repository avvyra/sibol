import { parseStatementQuestion } from './statement-question.js'

// Splits a game question for display only: what is known, the numbers, the question.
// Every word stays, in the same order. In a list of numbers the commas, "=" and "and"
// between the items become separate tiles. Text that does not fit comes back whole.
//
// Parts, in reading order:
//   { type: 'fact', text }                 what is known, or an extra instruction
//   { type: 'ask', text }                  the question
//   { type: 'note', text }                 what a diagram shows
//   { type: 'pairs', items: [[label, value]] }
//   { type: 'numbers', items: [value] }

const NOTE = /\((Diagram description: [^()]+)\)/
const SENTENCE = /(?<=[.?!])\s+(?=["'“‘(]?[A-Z0-9₱])/
const ASKS = /\?$|^(?:At [^,]+, |For [^,]+, |Using [^,]+, )?(?:approximate|choose|classify|compare|complete|compute|construct|continue|convert|divide|draw|estimate|evaluate|explain|express|find|give|label|name|order|reduce|rewrite|round|share|show|sketch|state|use|write)\b/i

const PAIR = String.raw`[\p{L}-]+=\d[\d.,]*?`
// Only a list that ends its sentence can be lifted out and still read well.
const PAIRS = new RegExp(String.raw`^(.*?)\s*\b(${PAIR}(?:, (?:and )?${PAIR})+)\.$`, 'su')
const NUMBERS = /^([^:]+:)\s+((?:[\d./]+|_+)(?:, (?:[\d./]+|_+)){2,5})\.$/

export function splitQuestion(text) {
  const full = String(text ?? '').trim()
  const statement = parseStatementQuestion(full)
  const parts = splitBody(statement ? statement.question : full, Boolean(statement))
  return {
    full,
    // "Is this solution correct?" exactly as it is written
    check: statement ? full.slice(0, full.indexOf('?') + 1) : null,
    parts,
    claim: statement ? statement.answer : null,
  }
}

function splitBody(body, isStatement) {
  const parts = []
  const note = body.match(NOTE)
  const pieces = note
    ? [body.slice(0, note.index), { type: 'note', text: note[1] }, body.slice(note.index + note[0].length)]
    : [body]
  // A True or False statement is asked by its first line, so all of it is a fact.
  let asked = isStatement

  for (const piece of pieces) {
    if (typeof piece !== 'string') {
      parts.push(piece)
      continue
    }
    for (const sentence of piece.trim().split(SENTENCE).filter(Boolean)) {
      const type = !isStatement && ASKS.test(sentence) ? 'ask' : 'fact'
      if (type === 'ask') asked = true
      addSentence(parts, sentence, type)
    }
  }
  // Nothing that reads as a question: all of it is the question.
  if (!asked) return [{ type: 'ask', text: body }]
  return parts
}

function addSentence(parts, sentence, type) {
  const numbers = sentence.match(NUMBERS)
  const pairs = !numbers && sentence.match(PAIRS)
  if (numbers) {
    parts.push({ type, text: numbers[1] }, { type: 'numbers', items: numbers[2].split(', ') })
  } else if (pairs) {
    const [, before, list] = pairs
    if (before) parts.push({ type, text: /[.:?!,]$/.test(before) ? before : `${before}:` })
    parts.push({ type: 'pairs', items: list.split(/, (?:and )?/).map((item) => item.split('=')) })
  } else {
    const last = parts[parts.length - 1]
    // Sentences of one kind beside each other read as one paragraph.
    if (last?.text && last.type === type) last.text += ` ${sentence}`
    else parts.push({ type, text: sentence })
  }
}
