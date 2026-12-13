import { useHome } from '../homeStore'
import { Search } from './Search'
import { TopActions } from './TopActions'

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
      <TopActions />
    </header>
  )
}
