import { useCallback, type PointerEvent } from 'react'
import { prefersReducedMotion } from '../../characters/clay'

const REACH = 78 // px of screen the swell reaches either side of the pointer
const SWELL = 0.24 // extra scale directly under the pointer

/** Dock-style magnification: cells grow toward the pointer and settle back when it leaves. Mouse only. */
export function useDock() {
  const cells = (nav: HTMLElement) => nav.querySelectorAll<HTMLElement>('.menu-rail__cell')
  const reset = useCallback((e: PointerEvent<HTMLElement>) => {
    cells(e.currentTarget).forEach((c) => c.style.removeProperty('--mag'))
  }, [])
  const move = useCallback((e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse' || prefersReducedMotion()) return
    cells(e.currentTarget).forEach((c) => {
      const r = c.getBoundingClientRect()
      const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2))
      c.style.setProperty('--mag', (1 + SWELL * Math.exp(-((d / REACH) ** 2))).toFixed(3))
    })
  }, [])
  return { onPointerMove: move, onPointerLeave: reset }
}
