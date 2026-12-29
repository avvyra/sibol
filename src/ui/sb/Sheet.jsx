import { useEffect, useId, useRef } from 'react'
import { SbIconButton } from './Buttons.jsx'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]'

// Panel over the screen. variant "sheet" rises from the bottom edge; "dialog" sits
// in the middle and is for decisions. Mount it only while it is open.
// Escape and the dimmed area call onClose, Tab stays inside, and focus goes back
// to whatever opened it. A sheet focuses itself, so a phone keyboard does not pop
// up; a dialog focuses its first button, so put the safe choice first.
export function SbSheet({ variant = 'sheet', title, icon, closeLabel, describedBy, onClose, className = '', children }) {
  const titleId = useId()
  const panelRef = useRef(null)
  const onCloseRef = useRef(onClose)
  const dialog = variant === 'dialog'

  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    const opener = document.activeElement
    const panel = panelRef.current
    const first = dialog ? panel.querySelector(FOCUSABLE) : null
    ;(first ?? panel).focus()
    return () => opener?.focus?.()
  }, [dialog])

  // On the document, not the panel: a button that switches off while it works drops
  // the focus, and Escape and Tab still have to reach the open sheet.
  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape') {
        onCloseRef.current?.()
        return
      }
      if (e.key !== 'Tab') return
      const panel = panelRef.current
      const items = [...panel.querySelectorAll(FOCUSABLE)]
      if (!items.length) return e.preventDefault()
      const first = items[0]
      const last = items[items.length - 1]
      const at = document.activeElement
      const outside = !panel.contains(at)
      if (e.shiftKey && (outside || at === first || at === panel)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (outside || at === last)) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    // data-no-motion: lib/motion.js would scale the whole dimmed area. Phase 10 adds the real entrance.
    <div className={`sb-scrim is-${variant}`} data-no-motion onClick={(e) => e.target === e.currentTarget && onCloseRef.current?.()}>
      <section
        ref={panelRef}
        className={`sb-sheet is-${variant} ${className}`}
        role={dialog ? 'alertdialog' : 'dialog'}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={describedBy}
        tabIndex={-1}
      >
        <div className="sb-sheet-head">
          {icon}
          <h2 id={titleId}>{title}</h2>
          {closeLabel && <SbIconButton icon="close" label={closeLabel} onClick={() => onCloseRef.current?.()} />}
        </div>
        {children}
      </section>
    </div>
  )
}
