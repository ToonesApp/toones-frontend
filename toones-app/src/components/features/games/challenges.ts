import { create } from 'zustand'
import { getChallenges, getToken, type ApiChallenge } from '../../lib/api'

type ChallengeState = {
  list: ApiChallenge[]
  /** Challenges from friends that you have not played yet. */
  open: number
  load: () => Promise<void>
  /** Replaces one challenge, for example after you play it. */
  update: (c: ApiChallenge) => void
}

const countOpen = (list: ApiChallenge[]) => list.filter((c) => c.direction === 'received' && c.status === 'open').length

export const useChallenges = create<ChallengeState>()((set, get) => ({
  list: [],
  open: 0,
  load: async () => {
    if (!getToken()) return set({ list: [], open: 0 })
    try {
      const list = await getChallenges()
      set({ list, open: countOpen(list) })
    } catch {
      // Challenges are a bonus; the page works without them
    }
  },
  update: (c) => {
    const list = get().list.map((x) => (x.id === c.id ? c : x))
    set({ list, open: countOpen(list) })
  },
}))
