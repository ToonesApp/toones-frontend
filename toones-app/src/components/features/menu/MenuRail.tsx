import { useState, type ComponentProps } from 'react'
import { ClayCharacter } from '../../characters/ClayCharacter'
import { PaperChip } from '../../ui'
import { MENU, type MenuId } from './menu'
import { useDock } from './useDock'
import './menu.css'

type CharacterProps = Omit<ComponentProps<typeof ClayCharacter>, 'species'>

type MenuRailProps = {
  active: MenuId | null
  onSelect: (id: MenuId) => void
  unread?: boolean
  /** Per-item character overrides (mood, gaze, hiding during the arrival). */
  character?: (id: MenuId) => CharacterProps
  className?: string
}

export function MenuRail({ active, onSelect, unread = false, character, className }: MenuRailProps) {
  const dock = useDock()
  const [hover, setHover] = useState<MenuId | null>(null)
  // A subtle life of their own: the one under the pointer perks up and bobs, the current page waves now and then
  const mascot = (id: MenuId) => {
    const base = character?.(id) ?? {}
    const hovered = hover === id
    return {
      ...base,
      mood: hovered && (base.mood ?? 'idle') === 'idle' ? ('happy' as const) : base.mood,
      bounce: Math.max(base.bounce ?? 0, hovered ? 2.5 : 0),
      idleWaves: active === id,
    }
  }
  return (
    <PaperChip as="nav" radius="rail" className={['menu-rail', className].filter(Boolean).join(' ')} aria-label="Menu" {...dock}>
      {MENU.map((m) => (
        <button
          key={m.id}
          type="button"
          className="menu-rail__cell ui-press"
          aria-current={active === m.id ? 'page' : undefined}
          aria-label={m.id === 'inbox' && unread ? 'Inbox, unread messages' : m.label}
          title={m.label}
          data-menu={m.id}
          onClick={() => onSelect(m.id)}
          onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(m.id)}
          onPointerLeave={() => setHover(null)}
        >
          <ClayCharacter species={m.species} size={48} fill={0.86} {...mascot(m.id)} />
          <span className="menu-rail__label">{m.label}</span>
          {m.id === 'inbox' && unread && <span className="menu-rail__dot" aria-hidden="true" />}
        </button>
      ))}
    </PaperChip>
  )
}
