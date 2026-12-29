import { useEffect } from 'react'

// A phone keyboard covers the page without resizing it, so CSS alone cannot tell.
// This keeps --sb-keyboard at the covered height on `ref`, and the screen's own
// styles shorten it by that much, so fields and buttons sit just above the keyboard.
export function useKeyboardSpace(ref) {
  useEffect(() => {
    const view = window.visualViewport
    const screen = ref.current
    if (!view || !screen) return
    const fit = () => {
      const zoomed = view.scale > 1.01
      const covered = screen.parentElement.getBoundingClientRect().bottom - (view.offsetTop + view.height)
      screen.style.setProperty('--sb-keyboard', `${zoomed ? 0 : Math.max(0, Math.round(covered))}px`)
    }
    fit()
    view.addEventListener('resize', fit)
    view.addEventListener('scroll', fit)
    return () => {
      view.removeEventListener('resize', fit)
      view.removeEventListener('scroll', fit)
    }
  }, [ref])
}
