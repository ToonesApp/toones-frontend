import { useEffect } from 'react'
import { LookAvatar } from '../../../characters/LookAvatar'
import { DEFAULT_LOOK } from '../../../characters/avatar'
import { BellIcon, CommentIcon, FriendIcon, GamepadIcon, HeartIcon, PaperChip, PinIcon, SoundIcon } from '../../../ui'
import { getToken, type ApiNotification } from '../../../lib/api'
import { useGo } from '../../../lib/pageNav'
import { useFeed } from '../../feed/feedStore'
import { describe, useNotices } from '../../feed/notices'
import { ago } from '../format'
import { usePopover } from '../usePopover'
import './notices.css'

const ICONS = { pin: PinIcon, listen: SoundIcon, game: GamepadIcon, heart: HeartIcon, comment: CommentIcon, friend: FriendIcon } as const
const POLL_MS = 60_000

/** The person's avatar with a small corner badge: blue for the globe, amber for games, so a glance tells which. */
function Row({ n, onOpen }: { n: ApiNotification; onOpen: (n: ApiNotification, to: string) => void }) {
  const d = describe(n)
  const Icon = ICONS[d.icon]
  return (
    <li>
      <button type="button" className={n.read ? 'notice ui-press' : 'notice is-unread ui-press'} onClick={() => onOpen(n, d.to)}>
        <span className="notice__avatar">
          <LookAvatar look={n.actor.look ?? DEFAULT_LOOK} size={44} />
          <span className={`notice__badge notice__badge--${n.kind}`} aria-hidden="true">
            <Icon size={11} />
          </span>
        </span>
        <span className="notice__body">
          <span className="notice__text">{d.text}</span>
          <span className="notice__time">{ago(new Date(n.createdAt).getTime())}</span>
        </span>
        {!n.read && <span className="notice__dot" aria-label="Unread" />}
      </button>
    </li>
  )
}

export function NotificationsBell() {
  const list = useNotices((s) => s.list)
  const unreadAll = useNotices((s) => s.unread)
  const notify = useFeed((s) => s.settings.notify)
  const go = useGo()
  const { open, setOpen, ref } = usePopover<HTMLDivElement>()
  const signedIn = !!getToken()
  const unread = notify ? unreadAll : 0

  // Fetch on arrival, then once a minute while the tab is showing
  useEffect(() => {
    if (!signedIn) return
    const load = () => document.visibilityState === 'visible' && void useNotices.getState().load()
    load()
    const id = window.setInterval(load, POLL_MS)
    document.addEventListener('visibilitychange', load)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', load)
    }
  }, [signedIn])

  if (!signedIn) return null

  const openOne = (n: ApiNotification, to: string) => {
    useNotices.getState().markRead([n.id])
    setOpen(false)
    go(to)
  }

  return (
    <div ref={ref} className="notices">
      <PaperChip as="button" type="button" className="notices__btn ui-press" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'} aria-haspopup="true" aria-expanded={open} onClick={() => setOpen(!open)}>
        <BellIcon size={20} />
        {unread > 0 && <span className="notices__count num">{unread > 9 ? '9+' : unread}</span>}
      </PaperChip>
      {open && (
        <PaperChip radius="card" className="notices__panel" role="dialog" aria-label="Notifications">
          <div className="notices__head">
            <h2>Notifications</h2>
            {unread > 0 && (
              <button type="button" className="ui-quiet" onClick={() => useNotices.getState().markAllRead()}>
                Mark all read
              </button>
            )}
          </div>
          {!notify ? (
            <p className="notices__empty">Notifications are off. Turn them on in Settings.</p>
          ) : !list.length ? (
            <p className="notices__empty">Nothing new. Likes, comments, listens, new followers, new drops and game results show up here.</p>
          ) : (
            <ul className="notices__list">
              {list.map((n) => (
                <Row key={n.id} n={n} onOpen={openOne} />
              ))}
            </ul>
          )}
        </PaperChip>
      )}
    </div>
  )
}
