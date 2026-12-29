import { masteryBand } from '../../lib/mastery.js'

const STAGE = { red: 0, orange: 1, green: 2 }

// 0 seed (under 40%), 1 sprout (40 to 69), 2 leafy (70 and up), 3 in flower (100).
// Worked out from the rounded percent, so the picture always matches the number.
export function masteryStage(score) {
  const pct = Math.round((score ?? 0) * 100)
  return { pct, stage: pct >= 100 ? 3 : STAGE[masteryBand(pct / 100)] }
}

export function SbPlant({ stage = 0, size = 24, className = '' }) {
  return (
    <svg className={`sb-plant ${className}`} width={size} height={size} viewBox="0 0 28 28" aria-hidden="true">
      <path className="sb-plant-soil" d="M5 25c5-2.5 13-2.5 18 0" fill="none" strokeWidth="2.4" strokeLinecap="round" />
      {stage === 0 && <path className="sb-plant-seed" d="M14 23c-3.5-1-4-5 0-8 4 3 3.5 7 0 8Z" strokeWidth="1.6" />}
      {stage >= 1 && (
        <>
          <path className="sb-plant-stem" d="M14 24V12" fill="none" strokeWidth="2.2" strokeLinecap="round" />
          <path className="sb-plant-leaf" d="M14 18C9 18 5.5 15 5 10c5 0 8.5 3 9 8ZM14 17c.5-5 4-8 9-8 0 5-4 8-9 8Z" strokeWidth="1.4" />
        </>
      )}
      {stage >= 2 && <path className="sb-plant-leaf is-new" d="M14 12C10 12 8 9 8 5c4 0 6 3 6 7ZM14 11c0-4 2-7 6-7 0 4-2 7-6 7Z" strokeWidth="1.4" />}
      {stage === 3 && <circle className="sb-plant-flower" cx="14" cy="6" r="4.2" strokeWidth="1.4" />}
    </svg>
  )
}

// A vine that fills up, with a plant at its tip. Spans, so it can sit in a button. `score` is 0 to 1, as in lib/mastery.js.
export function SbMasteryMeter({ score, label, showValue = true, className = '' }) {
  const { pct, stage } = masteryStage(score)
  return (
    <span className={`sb-mastery ${className}`}>
      <span className={`sb-vine is-stage-${stage}`} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <i style={{ width: `${pct}%` }} />
      </span>
      <SbPlant stage={stage} />
      {showValue && <b aria-hidden="true">{pct}%</b>}
    </span>
  )
}
