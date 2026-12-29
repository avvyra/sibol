import gaboHead from '../../assets/gabo/gabo-head.webp'
import { Mascot } from '../Mascot.jsx'
import { SbBackButton } from './Buttons.jsx'
import SbIcon from './Icons.jsx'

// tone: plain | board (the denim class board; everything inside turns light)
export function SbCard({ as: Tag = 'div', tone = 'plain', className = '', children, ...props }) {
  return (
    <Tag className={`sb-card ${tone === 'board' ? 'is-board sb-on-dark' : ''} ${className}`} {...props}>
      {children}
    </Tag>
  )
}

// tone: sand | mint | sun | cheek | sky | danger
export function SbTag({ tone = 'sand', icon, className = '', children }) {
  return (
    <span className={`sb-tag is-${tone} ${className}`}>
      {icon && <SbIcon name={icon} size={20} />}
      {children}
    </span>
  )
}

// Icon on a soft leaf-shaped tile. tone: sand | mint | sun | cheek | sky
export function SbTile({ icon, tone = 'sand', className = '' }) {
  return <span className={`sb-tile is-${tone} ${className}`}><SbIcon name={icon} /></span>
}

// Icon and tone of each learning mode, the same in setup, the profile and the mode switch.
export const MODE_TILE = {
  none: { icon: 'sparkle', tone: 'sun' },
  kalma: { icon: 'wave', tone: 'mint' },
  pakinig: { icon: 'ear', tone: 'sky' },
  hakbang: { icon: 'steps', tone: 'cheek' },
}

// What Teacher Gabo says. Add the class has-tail when he stands on its right.
export function SbBubble({ as: Tag = 'div', className = '', children, ...props }) {
  return <Tag className={`sb-bubble ${className}`} {...props}>{children}</Tag>
}

// Connection state. The dot also changes shape, so it does not rely on color.
export function SbNetStatus({ online, tt }) {
  return (
    <span className={`sb-net ${online ? '' : 'is-off'}`}>
      <i aria-hidden="true" />
      {tt(online ? 'common.online' : 'common.offline')}
    </span>
  )
}

// Main pages show the SIBOL brand; sub-pages pass onBack and show Back instead.
// `children` holds extra controls on the right, such as the sound button.
export function SbTopBar({ tt, online, onBack, children, className = '' }) {
  return (
    <header className={`sb-top ${className}`}>
      {onBack ? (
        <SbBackButton label={tt('common.back')} onClick={onBack} />
      ) : (
        <span className="sb-brand"><img src={gaboHead} alt="" />SIBOL</span>
      )}
      <div className="sb-top-end">
        <SbNetStatus online={online} tt={tt} />
        {children}
      </div>
    </header>
  )
}

// Title of a main tab, with Teacher Gabo standing on the edge of the colored top.
// Goes under SbTopBar inside .sb-hero. `scene` and `pose` are passed on to Mascot.
export function SbHeroTitle({ id, title, size = '', scene, pose, children }) {
  return (
    <div className="sb-hero-title">
      <div>
        <h1 id={id} className={size}>{title}</h1>
        {children}
      </div>
      <Mascot size={128} alt="" scene={scene} pose={pose} />
    </div>
  )
}

// Numbers and math signs drifting slowly behind a page. Must be the first child of
// .sb-page. Off in Calm and still with reduced motion (components.css).
export function SbMathFloat() {
  return <div className="sb-float" aria-hidden="true"><i /></div>
}
