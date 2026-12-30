import seed from '../../assets/art/plant-0.webp'
import sprout from '../../assets/art/plant-1.webp'
import bud from '../../assets/art/plant-2.webp'
import flower from '../../assets/art/plant-3.webp'
import { masteryBand } from '../../lib/mastery.js'

const STAGE = { red: 0, orange: 1, green: 2 }

// 0 seed (under 40%), 1 sprout (40 to 69), 2 in bud (70 and up), 3 in flower (100).
// Worked out from the rounded percent, so the picture always matches the number.
export function masteryStage(score) {
  const pct = Math.round((score ?? 0) * 100)
  return { pct, stage: pct >= 100 ? 3 : STAGE[masteryBand(pct / 100)] }
}

const PLANTS = [seed, sprout, bud, flower]

export function SbPlant({ stage = 0, size = 24, className = '' }) {
  return <img src={PLANTS[stage]} alt="" width={size} height={size} className={`sb-plant is-stage-${stage} ${className}`} />
}

// A vine that fills up, with a plant at its tip. Spans, so it can sit in a button. `score` is 0 to 1, as in lib/mastery.js.
export function SbMasteryMeter({ score, label, showValue = true, className = '' }) {
  const { pct, stage } = masteryStage(score)
  return (
    <span className={`sb-mastery ${className}`}>
      <span className="sb-vine" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <i style={{ width: `${pct}%` }} />
      </span>
      <SbPlant stage={stage} />
      {showValue && <b aria-hidden="true">{pct}%</b>}
    </span>
  )
}
