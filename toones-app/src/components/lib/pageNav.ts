import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'

/** Fetch the code for the three main pages ahead of time, so switching between them never waits on the network. */
let warmed = false
export function preloadPages() {
  if (warmed) return
  warmed = true
  void import('../features/home/HomePage')
  void import('../features/feed/FeedPage')
  void import('../features/games/GamesPage')
}

/** Navigate between the main pages with a soft cross-fade; the nav and top bar stay put and entrance animations are skipped. */
export function useGo() {
  const navigate = useNavigate()
  return useCallback(
    (to: string) => {
      preloadPages()
      document.documentElement.dataset.soft = '1'
      navigate(to, { viewTransition: true })
    },
    [navigate],
  )
}
