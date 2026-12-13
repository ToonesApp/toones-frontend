import { useNavigate } from 'react-router-dom'
import { SegmentedTabs } from '../../../ui'
import { useHome } from '../homeStore'
import { AccountMenu } from './AccountMenu'
import { Search } from './Search'

const VIEWS = [
  { value: 'globe', label: 'Globe' },
  { value: 'feed', label: 'Feed' },
] as const

export function Header() {
  const globe = useHome((s) => s.globe)
  const navigate = useNavigate()

  return (
    <header className="hud-top">
      <div className="hud-top__left">
        <button type="button" className="brand-wordmark ui-press" aria-label="TOONES, show the whole Earth" onClick={() => globe?.wholeEarth()}>
          TOONES
        </button>
        <div className="hud-switch-wrap" data-arrive="top">
          <SegmentedTabs aria-label="Globe or feed" options={VIEWS} value="globe" onChange={(v) => v === 'feed' && navigate('/feed')} />
        </div>
      </div>
      <Search />
      <AccountMenu />
    </header>
  )
}
