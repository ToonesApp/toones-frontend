import { NightToggle } from '../../../ui'
import { useHome } from '../homeStore'
import { AccountMenu } from './AccountMenu'
import { Search } from './Search'

export function Header() {
  const globe = useHome((s) => s.globe)
  return (
    <header className="hud-top">
      <div className="hud-top__left">
        <button type="button" className="brand-wordmark ui-press" aria-label="TOONES, show the whole Earth" onClick={() => globe?.wholeEarth()}>
          TOONES
        </button>
      </div>
      <Search />
      <div className="top-right">
        <NightToggle hideLabel />
        <AccountMenu />
      </div>
    </header>
  )
}
