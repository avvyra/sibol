import React from 'react'

const choices = new Set(['wave', 'idle', 'listen', 'read', 'write', 'geometry', 'calm', 'idea', 'point', 'celebrate'])

/** Transparent, offline-ready Sibo. The surrounding UI supplies the label by default. */
export function Sibo({ pose = 'wave', size = 160, alt = '', className = '', animated = true }) {
  const name = choices.has(pose) ? pose : 'idle'
  const base = import.meta.env.BASE_URL + 'sibo/'
  const file = '/sibo-' + name + '.svg'
  const still = base + 'still' + file
  return (
    <picture className={className} style={{ display: 'block', width: size, maxWidth: '100%', flexShrink: 0 }}>
      {animated && (
        <source media="(prefers-reduced-motion: no-preference)" srcSet={base + 'motion' + file} />
      )}
      <img src={still} width={size} height={size} alt={alt}
        style={{ display: 'block', width: '100%', height: 'auto', objectFit: 'contain' }} />
    </picture>
  )
}

export default Sibo
