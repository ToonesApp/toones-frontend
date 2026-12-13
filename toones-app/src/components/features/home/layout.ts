import type { LngLat } from '../../lib/geo'
import { uiZoom } from '../../lib/uiZoom'

/** Globe center on Home's first frame: the Americas and Atlantic. The Auth hand-off globe uses the same view. */
export const HOME_START: LngLat = [-74, 36]

/** Panel state on first load; the hand-off globe targets the box it leaves free. */
/** Closed until asked for, so the globe is the whole picture. */
export const initialPanelOpen = () => false

/** HUD edges around the globe. The globe never sits under the HUD; the Auth → Home transition targets the same box. */
export function globeInsets(W: number, panelOpen: boolean, landing = false) {
  if (landing) return { left: 0, right: 0, top: 0, bottom: 0 }
  const narrow = W < 900
  // The HUD grows with the interface scale (see uiZoom), so the margins it needs do too.
  const z = narrow ? 1 : uiZoom()
  const px = (n: number) => Math.round(n * z)
  return {
    left: px(narrow ? 12 : panelOpen ? 400 : 84),
    right: px(narrow ? 12 : 84),
    top: px(narrow ? 144 : 64),
    bottom: px((narrow ? 76 : 16) + 52),
  }
}

/** Whole-Earth circle inside the HUD-free box. */
export function globeTarget(W: number, H: number, panelOpen: boolean, landing = false) {
  const p = globeInsets(W, panelOpen, landing)
  // The landing globe owns its whole box; 8% is left around it for the atmosphere glow.
  const R = landing
    ? (Math.min(W, H) / 2) * 0.92
    : Math.max(70, Math.min((W - p.left - p.right) / 2, (H - p.top - p.bottom) / 2) - 8)
  return { cx: (p.left + W - p.right) / 2, cy: p.top + (H - p.top - p.bottom) / 2, R }
}

export const isNarrow = () => window.innerWidth < 900
