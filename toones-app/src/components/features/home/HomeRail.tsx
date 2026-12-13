import { useGo } from '../../lib/pageNav'
import { MENU_PATH, type MenuId } from '../menu/menu'
import { useEffect } from 'react'
import { useChallenges } from '../games/challenges'
import { GamesButton } from '../menu/GamesButton'
import { MenuRail } from '../menu/MenuRail'
import { useArrival } from '../transition/arrivalStore'
import { useHome } from './homeStore'

export function HomeRail() {
  const go = useGo()
  const arriving = useArrival((s) => s.active)
  const landed = useArrival((s) => s.landed)
  const happy = useArrival((s) => s.happy)
  const challenges = useChallenges((s) => s.open)
  const unread = challenges > 0
  useEffect(() => {
    void useChallenges.getState().load()
  }, [])

  const onSelect = (id: MenuId) => {
    const home = useHome.getState()
    if (id === 'globe') {
      home.clearSpot()
      home.globe?.wholeEarth()
    } else go(MENU_PATH[id])
  }

  return (
    <div className="home-rail" data-arrive="left">
      <MenuRail
        active="globe"
        unread={unread}
        onSelect={onSelect}
        character={(id) => ({
          mood: happy.includes(id) ? 'happy' : 'idle',
          style: arriving && !landed.includes(id) ? { visibility: 'hidden' } : undefined,
        })}
      />
      <GamesButton />
    </div>
  )
}
