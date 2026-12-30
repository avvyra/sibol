import { RichText } from '../ui/Primitives.jsx'
import { splitQuestion } from './question-parts.js'

// A game question on the question card. Splitting is for the eyes only: screen readers
// get the question as it is written.
export default function QuestionText({ text, tt, lang }) {
  const { full, check, parts, claim } = splitQuestion(text)
  if (!check && parts.length === 1) return <div className="sb-game-q"><p><RichText>{full}</RichText></p></div>

  return (
    <>
      <p className="sr-only">{full}</p>
      <div className="sb-game-q" aria-hidden="true">
        {check && <p>{lang === 'en' ? check : tt('games.statementCheck')}</p>}
        {parts.map((part, index) => <Part key={index} {...part} />)}
        {claim && <p className="sb-q-claim"><b>{tt('games.proposedAnswer')}:</b><span>{claim}</span></p>}
      </div>
    </>
  )
}

function Part({ type, text, items }) {
  if (type === 'pairs') {
    return <dl className="sb-q-data">{items.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  }
  if (type === 'numbers') {
    return <ul className="sb-q-data is-three">{items.map((value, index) => <li key={index}>{value}</li>)}</ul>
  }
  return <p className={{ fact: 'sb-q-text', note: 'sb-q-note' }[type]}><RichText>{text}</RichText></p>
}
