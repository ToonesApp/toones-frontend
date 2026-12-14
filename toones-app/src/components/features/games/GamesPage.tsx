import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import { ApiError, getToken, me } from '../../lib/api'
import { useGo } from '../../lib/pageNav'
import { KEYS, read, readJSON, useNight } from '../../lib/storage'
import { FeedSky } from '../feed/skyEngine'
import { useHome, type User } from '../home/homeStore'
import { TopActions } from '../home/hud/TopActions'
import { GamesButton } from '../menu/GamesButton'
import { MenuRail } from '../menu/MenuRail'
import { MENU_PATH } from '../menu/menu'
import { stopPlayback } from '../home/player'
import { Hub } from './Hub'
import { useScores } from './scores'
import '../home/home.css'
import './games.css'

const Play = lazy(() => import('./Play'))
const Credits = lazy(() => import('./Credits'))

function Sky() {
  const ref = useRef<HTMLCanvasElement>(null)
  const sky = useRef<FeedSky | null>(null)
  const [night] = useNight()
  const nightRef = useRef(night)

  useEffect(() => {
    if (!ref.current) return
    const s = new FeedSky(ref.current, nightRef.current)
    sky.current = s
    return () => s.destroy()
  }, [])

  useEffect(() => {
    nightRef.current = night
    sky.current?.setNight(night)
  }, [night])

  return <canvas ref={ref} className="games-sky" aria-hidden="true" />
}

export default function GamesPage() {
  const go = useGo()
  const [, recheck] = useState(0)
  useEffect(() => {
    stopPlayback()
    useHome.setState({ user: readJSON<User>(KEYS.user, { name: '', email: '' }), xp: Number(read(KEYS.xp) ?? 0) || 0 })
    void useScores.getState().load()
    // A token in storage is not proof of a session (it may have expired), so ask the server
    // and drop it if refused. Network errors keep it: offline is not signed out.
    if (getToken()) {
      me().catch((e) => {
        if (e instanceof ApiError && e.status === 401) {
          useHome.getState().signOut()
          void useScores.getState().load()
          recheck((n) => n + 1)
        }
      })
    }
  }, [])

  return (
    <div className="games">
      <Sky />
      <header className="hud-top">
        <div className="hud-top__left">
          <Link to="/home" className="brand-wordmark ui-press" aria-label="TOONES, back to the globe">
            TOONES
          </Link>
        </div>
        <TopActions />
      </header>
      <div className="home-rail">
        <MenuRail active={null} onSelect={(id) => go(MENU_PATH[id])} />
        <GamesButton active />
      </div>
      <Suspense fallback={null}>
        <Routes>
          <Route index element={<Hub />} />
          <Route path="credits" element={<Credits />} />
          <Route path=":game" element={<Play />} />
        </Routes>
      </Suspense>
    </div>
  )
}
