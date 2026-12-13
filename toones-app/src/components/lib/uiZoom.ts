/**
 * One scale for the whole interface, so it keeps its proportions from a 32" monitor down to an 11" laptop.
 *
 * - A window of about 1700×867 or less is the design size: 1×.
 * - Bigger windows scale up in proportion, to at most 1.5×, like browser zoom would.
 * - Very short windows (small laptops) shrink a little so panels still fit, to at least 0.85×.
 * - Below DESKTOP_MIN the pages switch to their stacked mobile layouts, which are never scaled.
 *
 * Published as the CSS variable --ui-zoom on <html>; page chrome uses `zoom: var(--ui-zoom, 1)`.
 * Canvas and map scenes are not zoomed, because they already size themselves to the window.
 */
const BASE_W = 1700
const BASE_H = 867
const SHORT_H = 760
const DESKTOP_MIN = 1100
const MAX_ZOOM = 1.5
const MIN_ZOOM = 0.85

export function uiZoomFor(w: number, h: number): number {
  if (w < DESKTOP_MIN) return 1
  const grow = Math.min(w / BASE_W, h / BASE_H)
  const z = grow > 1 ? Math.min(MAX_ZOOM, grow) : h < SHORT_H ? Math.max(MIN_ZOOM, h / SHORT_H) : 1
  return Math.round(z * 100) / 100
}

/** The current scale, for layout math that has to agree with the CSS (e.g. the globe's keep-clear margins). */
export const uiZoom = () => (typeof window === 'undefined' ? 1 : uiZoomFor(window.innerWidth, window.innerHeight))

/** Keeps --ui-zoom on <html> in step with the window. Call once at startup. */
export function installUiZoom() {
  const apply = () => document.documentElement.style.setProperty('--ui-zoom', String(uiZoom()))
  apply()
  window.addEventListener('resize', apply)
}
