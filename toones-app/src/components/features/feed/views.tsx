import { useState } from 'react'
import { ProfileStats } from '../friends/ProfileStats'
import { ClayCharacter } from '../../characters/ClayCharacter'
import { LookAvatar } from '../../characters/LookAvatar'
import { useLook } from '../../characters/lookStore'
import { BioCard } from '../profile/BioCard'
import { LevelCard } from '../profile/LevelCard'
import { ProfileEditor } from '../profile/ProfileEditor'
import { ApiError, deleteAccount } from '../../lib/api'
import { KEYS, setNight, useNight, write } from '../../lib/storage'
import { ClayButton, ConfirmDialog, PaperChip, SegmentedTabs } from '../../ui'
import { displayName, useHome } from '../home/homeStore'
import { useFeed, visibleToones, type Settings, type Tab } from './feedStore'
import { ChallengeRows } from '../games/ChallengeRows'
import { useChallenges } from '../games/challenges'
import { SkeletonCard, ToonCard } from './ToonCard'

const TABS: readonly { value: Tab; label: string }[] = [
  { value: 'nearby', label: 'Nearby' },
  { value: 'new', label: 'New' },
  { value: 'saved', label: 'Saved' },
]

export function FeedView() {
  const toones = useFeed((s) => s.toones)
  const status = useFeed((s) => s.status)
  const settling = useFeed((s) => s.settling)
  const tab = useFeed((s) => s.tab)
  const origin = useFeed((s) => s.origin)
  const nearby = useFeed((s) => s.nearby)
  const { setTab, load } = useFeed.getState()
  const list = visibleToones({ toones, nearby, tab, origin })
  const loading = status === 'idle' || (status === 'loading' && !toones.length) || settling

  return (
    <>
      <div className="feed-head">
        <h1>Feed</h1>
        <SegmentedTabs aria-label="Sort the feed" options={TABS} value={tab} onChange={setTab} />
      </div>

      {loading ? (
        <>
          <SkeletonCard />
          <SkeletonCard />
        </>
      ) : status === 'error' && !toones.length ? (
        <Empty title="Can’t reach Toones" body="The server may be waking up. That can take up to a minute." action="Try again" onAction={() => void load()} />
      ) : !list.length ? (
        !toones.length ? (
          <Empty title="No Toones yet" body="Be the first: record a sound where you are." action="Record a Toone" onAction={() => useFeed.getState().setSheet(true)} />
        ) : tab === 'saved' ? (
          <Empty title="No saved Toones yet" body="Tap the heart on a Toone to keep it here." action="Browse new Toones" onAction={() => setTab('new')} />
        ) : (
          <Empty title="Nothing nearby" body="No Toones near you right now." action="Browse new Toones" onAction={() => setTab('new')} />
        )
      ) : (
        list.map((t) => <ToonCard key={t.id} toone={t} />)
      )}
    </>
  )
}

function Empty({ title, body, action, onAction }: { title: string; body: string; action: string; onAction: () => void }) {
  return (
    <PaperChip radius="card" className="empty">
      <ClayCharacter species="pip" size={140} mood="talk" idleWaves interactive fill={0.7} />
      <h2>{title}</h2>
      <p>{body}</p>
      <ClayButton variant="ink" onClick={onAction}>
        {action}
      </ClayButton>
    </PaperChip>
  )
}

export function InboxView() {
  const received = useChallenges((s) => s.list.some((c) => c.direction === 'received'))

  return (
    <>
      <div className="feed-head">
        <h1>Inbox</h1>
      </div>
      <ChallengeRows />
      {!received && <p className="view-note">Nothing from your friends yet. Game challenges and messages they send you show up here. Likes, listens and new drops are under the bell.</p>}
    </>
  )
}

const SWITCHES: readonly { key: keyof Settings | 'night'; label: string; hint: string }[] = [
  { key: 'autoplay', label: 'Auto-play next', hint: 'Play the next Toone when one ends' },
  { key: 'react', label: 'Characters react', hint: 'The rail looks, hops and sleeps' },
  { key: 'notify', label: 'Notifications', hint: 'Likes, comments and new Toones nearby' },
  { key: 'night', label: 'Night mode', hint: 'Shared with the globe' },
]

/** Deleting the account erases everything it made on the server, then wipes this device and starts clean. */
function DeleteAccount() {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const confirm = async (password: string) => {
    setBusy(true)
    setError(null)
    try {
      await deleteAccount(password)
    } catch (e) {
      setBusy(false)
      setError(e instanceof ApiError ? e.message : 'Couldn’t delete your account. Try again.')
      return
    }
    useHome.getState().signOut()
    for (const key of [KEYS.drops, KEYS.xp, KEYS.listens, KEYS.inboxRead]) write(key, null)
    window.location.assign('/')
  }

  return (
    <>
      <PaperChip radius="card" className="settings settings--danger">
        <div className="setting">
          <span>
            <span className="setting__label">Delete account</span>
            <span className="setting__hint">Erases your Toones, comments, likes, friends and scores for good.</span>
          </span>
          <button type="button" className="ui-btn ui-press ui-btn--ghost setting__danger" onClick={() => { setError(null); setOpen(true) }}>
            Delete
          </button>
        </div>
      </PaperChip>
      <ConfirmDialog
        open={open}
        title="Delete your account?"
        body="Everything you made is removed, and your friends lose their link to you. This can’t be undone."
        confirmLabel="Delete my account"
        passwordHint="Your password (leave it empty if you sign in with Google)"
        busy={busy}
        error={error}
        onConfirm={(p) => void confirm(p)}
        onCancel={() => setOpen(false)}
      />
    </>
  )
}

export function SettingsView() {
  const settings = useFeed((s) => s.settings)
  const setSetting = useFeed((s) => s.setSetting)
  const user = useHome((s) => s.user)
  const [night] = useNight()
  const [editing, setEditing] = useState(false)
  const look = useLook(user.email)
  const name = displayName(user)
  const handle = user.email ? `@${user.email.split('@')[0]}` : ''

  return (
    <>
      <div className="feed-head">
        <h1>Settings</h1>
      </div>
      <PaperChip radius="card" className="profile">
        <button type="button" className="profile__main" aria-haspopup="dialog" onClick={() => setEditing(true)}>
          <LookAvatar look={look} size={64} />
          <span className="profile__who">
            <span className="profile__name ell">{name}</span>
            {handle && <span className="profile__sub ell">{handle}</span>}
          </span>
          <span className="profile__edit">Edit character</span>
        </button>
        <BioCard />
        <ProfileStats />
      </PaperChip>
      <LevelCard look={look} />
      <ProfileEditor open={editing} email={user.email} initial={look} onClose={() => setEditing(false)} />
      <PaperChip radius="card" className="settings">
        {SWITCHES.map((s) => {
          const on = s.key === 'night' ? night : settings[s.key]
          return (
            <label key={s.key} className="setting">
              <span>
                <span className="setting__label">{s.label}</span>
                <span className="setting__hint">{s.hint}</span>
              </span>
              <input
                type="checkbox"
                role="switch"
                className="switch"
                checked={on}
                onChange={(e) => (s.key === 'night' ? setNight(e.target.checked) : setSetting(s.key, e.target.checked))}
              />
            </label>
          )
        })}
      </PaperChip>
      <DeleteAccount />
    </>
  )
}
