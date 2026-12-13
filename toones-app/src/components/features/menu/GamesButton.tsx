import { useEffect } from 'react'
import { preloadPages, useGo } from '../../lib/pageNav'
import { GamepadIcon, PaperChip } from '../../ui'
import { useDock } from './useDock'
import './menu.css'

/** Games sit apart from the personal menu, in a card of their own. */
export function GamesButton({ active = false }: { active?: boolean }) {
  const go = useGo()
  const dock = useDock()
  useEffect(() => {
    const t = window.setTimeout(preloadPages, 1200)
    return () => window.clearTimeout(t)
  }, [])
  return (
    <PaperChip as="nav" radius="rail" className="menu-rail games-nav" aria-label="Games" {...dock}>
      <button type="button" className="menu-rail__cell ui-press" aria-current={active ? 'page' : undefined} aria-label="Games" title="Games" onPointerEnter={preloadPages} onFocus={preloadPages} onClick={() => go('/games')}>
        <span className="menu-rail__icon">
          <GamepadIcon size={30} />
        </span>
      </button>
    </PaperChip>
  )
}
