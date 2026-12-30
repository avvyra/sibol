import { SbBuddy } from './Buddy.jsx'

// Teacher Gabo in front of his growing plant. It fills the space it is given and
// shrinks to fit, so it never pushes the controls off a small phone.
// layout: start | study | listen | hello | calm (see .sb-scene in components.css)
// `pose` is passed on to SbBuddy. The picture is decoration.
export function SbScene({ layout, pose, className = '' }) {
  return (
    <div className={`sb-scene is-${layout} ${className}`} aria-hidden="true">
      <div className="sb-scene-art">
        <svg className="sb-scene-plant" viewBox="0 0 340 300">
          <path d="M170 300C168 240 176 170 170 90" fill="none" stroke="#1f7a4d" strokeWidth="9" strokeLinecap="round" />
          <path d="M170 252C92 256 28 208 14 116 104 110 164 160 170 252Z" fill="#7fd69b" />
          <path d="M170 246C132 196 88 158 36 132" fill="none" stroke="#1f7a4d" strokeWidth="4" strokeLinecap="round" />
          <path d="M171 202C174 106 236 52 328 52 326 148 262 202 171 202Z" fill="#b4ecc0" />
          <path d="M176 196C212 146 254 106 304 76" fill="none" stroke="#1f7a4d" strokeWidth="4" strokeLinecap="round" />
          <path d="M170 96C140 76 138 38 168 12 196 40 198 76 170 96Z" fill="#ffcb3d" />
        </svg>
        <span className="sb-scene-gabo"><SbBuddy size="100%" pose={pose} /></span>
      </div>
    </div>
  )
}
