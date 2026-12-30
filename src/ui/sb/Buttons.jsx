import { playButtonSfx } from '../../lib/sound.js'
import SbIcon from './Icons.jsx'

// variant: primary | sun | ghost | danger | ghost-danger | link
// Plays the same click sound as the old Button (silent when muted). sound={false} is
// for buttons that never had one, and for those that start or stop a voice.
export function SbButton({ variant = 'primary', small = false, full = false, sound = true, icon, iconEnd, className = '', children, onClick, ...props }) {
  return (
    <button
      type="button"
      className={`sb-btn is-${variant} ${small ? 'is-small' : ''} ${full ? 'is-full' : ''} ${className}`}
      onClick={(e) => {
        if (sound) playButtonSfx()
        onClick?.(e)
      }}
      {...props}
    >
      {icon && <SbIcon name={icon} size={22} />}
      {children}
      {iconEnd && <SbIcon name={iconEnd} />}
    </button>
  )
}

// Icon-only button. `label` is required: it is the only name a screen reader gets.
export function SbIconButton({ icon, label, className = '', ...props }) {
  return (
    <button type="button" className={`sb-icon-btn ${className}`} aria-label={label} {...props}>
      <SbIcon name={icon} size={22} />
    </button>
  )
}

// The one back control: same place, shape and size on every sub-page.
export function SbBackButton({ className = '', ...props }) {
  return <SbIconButton icon="back" className={`sb-back ${className}`} {...props} />
}

// Pill filter that stays on or off.
export function SbChip({ active = false, className = '', children, ...props }) {
  return (
    <button type="button" className={`sb-chip ${className}`} aria-pressed={active} {...props}>
      {children}
    </button>
  )
}

// Segmented filter. options: [{ value, label, disabled }]
export function SbTabs({ label, options, value, onChange, className = '' }) {
  return (
    <div className={`sb-tabs ${className}`} role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className="sb-tab"
          aria-pressed={option.value === value}
          disabled={option.disabled}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
