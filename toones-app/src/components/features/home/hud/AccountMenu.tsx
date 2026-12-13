import type { CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { LookAvatar } from '../../../characters/LookAvatar'
import { useLook } from '../../../characters/lookStore'
import { PaperChip } from '../../../ui'
import { XP_PER_LEVEL, levelFromXp, progressFromXp } from '../../../lib/xp'
import { displayName, useHome } from '../homeStore'
import { stopPlayback } from '../player'
import { usePopover } from '../usePopover'
import { VerifyEmailNotice } from './VerifyEmailNotice'

export function AccountMenu() {
  const user = useHome((s) => s.user)
  const xp = useHome((s) => s.xp)
  const signOut = useHome((s) => s.signOut)
  const navigate = useNavigate()
  const { open, setOpen, ref } = usePopover<HTMLDivElement>()

  const name = displayName(user)
  const look = useLook(user.email)
  const level = levelFromXp(xp)
  const into = progressFromXp(xp)

  const onSignOut = () => {
    stopPlayback()
    signOut()
    navigate('/auth')
  }

  return (
    <div ref={ref} className="hud-account" data-arrive="right">
      <button
        type="button"
        className="hud-avatar ui-press"
        style={{ '--p': (into / XP_PER_LEVEL) * 100 } as CSSProperties}
        aria-label={`Account, level ${level}`}
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span className="hud-avatar__face">
          <LookAvatar look={look} size={34} />
        </span>
        <span className="hud-avatar__lv num" aria-hidden="true">
          {level}
        </span>
      </button>
      {open && (
        <PaperChip radius="card" className="hud-menu" role="dialog" aria-label="Account">
          <div className="hud-menu__who">
            <LookAvatar look={look} size={44} />
            <div className="hud-menu__names">
              <div className="ell hud-menu__name">{name}</div>
              {user.email && <div className="ell hud-menu__email">{user.email}</div>}
            </div>
          </div>
          <div className="hud-menu__level">
            <div className="hud-menu__line num">
              <span>Level {level}</span>
              <span>
                {XP_PER_LEVEL - into} xp to level {level + 1}
              </span>
            </div>
            <div className="hud-bar" role="progressbar" aria-label="Progress to next level" aria-valuemin={0} aria-valuemax={XP_PER_LEVEL} aria-valuenow={into}>
              <div className="hud-bar__fill" style={{ width: `${(into / XP_PER_LEVEL) * 100}%` }} />
            </div>
          </div>
          <VerifyEmailNotice />
          <div className="hud-menu__rule" />
          <button type="button" className="hud-menuitem" onClick={onSignOut}>
            Sign out
          </button>
        </PaperChip>
      )}
    </div>
  )
}
