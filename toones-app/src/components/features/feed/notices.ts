import { create } from 'zustand'
import { getNotifications, getToken, markNotificationsRead, type ApiNotification } from '../../lib/api'
import { findGame } from '../games/games'

type NoticeState = {
  list: ApiNotification[]
  unread: number
  load: () => Promise<void>
  markRead: (ids: string[]) => void
  markAllRead: () => void
}

const unreadOf = (list: ApiNotification[]) => list.filter((n) => !n.read).length

/** Notifications from the server: likes, comments, listens, new followers, new drops, and game results. */
export const useNotices = create<NoticeState>()((set, get) => ({
  list: [],
  unread: 0,
  load: async () => {
    if (!getToken()) return set({ list: [], unread: 0 })
    try {
      const { notifications, unread } = await getNotifications()
      set({ list: notifications, unread })
    } catch {
      // The bell just keeps what it had
    }
  },
  markRead: (ids) => {
    const list = get().list.map((n) => (ids.includes(n.id) ? { ...n, read: true } : n))
    set({ list, unread: unreadOf(list) })
    void markNotificationsRead({ ids }).catch(() => undefined)
  },
  markAllRead: () => {
    const list = get().list.map((n) => ({ ...n, read: true }))
    set({ list, unread: 0 })
    void markNotificationsRead({ all: true }).catch(() => undefined)
  },
}))

/** What to show for a notification: the sentence, its icon, and where tapping it goes. */
export function describe(n: ApiNotification): { text: string; icon: 'pin' | 'listen' | 'game' | 'heart' | 'comment' | 'friend'; to: string } {
  const who = n.actor.displayName || n.actor.username
  const title = n.sound ? `“${n.sound.title}”` : 'your Toone'
  const toone = n.sound ? `/feed?toone=${n.sound.id}` : '/feed'

  switch (n.type) {
    case 'like':
      return { text: `${who} liked ${title}`, icon: 'heart', to: toone }
    case 'comment':
      return { text: `${who} commented on ${title}${n.text ? `: ${n.text}` : ''}`, icon: 'comment', to: toone }
    case 'listen':
      return { text: `${who} listened to ${title}`, icon: 'listen', to: toone }
    case 'follow':
      return { text: `${who} started following you`, icon: 'friend', to: '/feed/friends' }
    case 'drop':
      return { text: `${who} dropped ${title}${n.sound?.place ? ` in ${n.sound.place}` : ''}`, icon: 'pin', to: toone }
    case 'challenge_result': {
      const game = findGame(n.game ?? '')?.title ?? 'a game'
      const theirs = n.score ?? 0
      const mine = n.otherScore ?? 0
      return {
        text: theirs > mine ? `${who} beat your ${game} score, ${theirs} to ${mine}` : theirs === mine ? `${who} tied your ${game} score` : `You won against ${who} in ${game}, ${mine} to ${theirs}`,
        icon: 'game',
        to: `/games/${n.game ?? ''}`,
      }
    }
  }
}
