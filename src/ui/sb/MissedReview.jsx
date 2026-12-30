import { RichText } from '../Primitives.jsx'
import { localizeChoice } from '../../lib/i18n.js'
import { SbBuddy } from './Buddy.jsx'
import { SbMessage } from './Messages.jsx'
import { SbCard, SbTag } from './Surfaces.jsx'

// The questions to look at again, after a class or a game.
// items: [{ key, tag, q, your, answer, solution }]. Without a solution, no explanation is shown.
export function SbMissedReview({ id, title, subtitle, items, lang, tt }) {
  if (!items.length) return null
  return (
    <section className="sb-review" aria-labelledby={id}>
      <div>
        <SbBuddy pose="idea" size={76} />
        <h2 id={id}>{title}</h2>
        <p>{subtitle}</p>
      </div>
      {items.map(({ key, tag, q, your, answer, solution }) => (
        <SbCard as="article" key={key} className="sb-missed">
          <div className="sb-missed-head">
            <SbTag tone="cheek" icon="repeat">{tt('games.results.needsReview')}</SbTag>
            {tag && <SbTag>{tag}</SbTag>}
          </div>
          <h3><RichText>{q}</RichText></h3>
          <dl>
            <div className="is-wrong"><dt>{tt('common.yourAnswer')}</dt><dd>{your ? localizeChoice(your, lang) : '—'}</dd></div>
            <div><dt>{tt('common.correctAnswer')}</dt><dd>{localizeChoice(answer, lang)}</dd></div>
          </dl>
          {solution && <SbMessage tone="tip" title={tt('common.explanation')}><RichText>{solution}</RichText></SbMessage>}
        </SbCard>
      ))}
    </section>
  )
}
