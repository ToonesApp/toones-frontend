import { ClayCharacter } from '../../characters/ClayCharacter'
import { LookAvatar } from '../../characters/LookAvatar'
import { useLooks } from '../../characters/lookStore'
import { getToken } from '../../lib/api'
import { useHome } from '../home/homeStore'
import { CommentIcon, HeartIcon, PauseIcon, PinIcon, PlayIcon, ShareIcon } from '../../ui'
import { toggleFeed } from './feedPlayer'
import { shareToone, useFeed, type Toone } from './feedStore'
import { fmtDur, initialOf, shortAgo } from './format'
import { burstNotes } from './notes'
import { Photos } from './Photos'
import { Waveform } from './Waveform'

export function LikeButton({ toone, className }: { toone: Toone; className?: string }) {
  const { liked, likes } = toone
  const toggleLike = useFeed((s) => s.toggleLike)
  return (
    <button
      type="button"
      className={['card-act ui-press', liked && 'is-liked', className].filter(Boolean).join(' ')}
      aria-pressed={liked}
      aria-label={liked ? 'Unlike' : 'Like'}
      onClick={(e) => {
        if (!liked && getToken() && !toone.id.startsWith('local-')) burstNotes(e.clientX, e.clientY)
        toggleLike(toone.id)
      }}
    >
      <HeartIcon filled={liked} />
      <span className="num">{likes}</span>
    </button>
  )
}

export function ToonCard({ toone }: { toone: Toone }) {
  const playing = useFeed((s) => s.playing?.id === toone.id)
  const elapsed = useFeed((s) => (s.playing?.id === toone.id ? s.playing.elapsed : 0))
  const email = useHome((s) => s.user.email)
  const comments = toone.comments
  const openDetail = useFeed((s) => s.openDetail)
  const setHover = useFeed((s) => s.setHover)
  const open = () => openDetail(toone.id)
  const mine = useLooks((s) => s.looks[email.toLowerCase()])
  const look = toone.look ?? (toone.mine ? mine : null)

  return (
    <article className={playing ? 'reel is-playing' : 'reel'} onPointerEnter={() => setHover(true)} onPointerLeave={() => setHover(false)}>
      <Photos toone={toone} cover onExpand={open} />
      <div className="reel__scrim" aria-hidden="true" />
      {/* Tapping anywhere on the cover plays or pauses, like a reel. */}
      <button type="button" className="reel__tap" tabIndex={-1} aria-hidden="true" onClick={() => toggleFeed(toone)} />

      <header className="reel__who">
        {look ? (
          <LookAvatar look={look} size={44} />
        ) : (
          <span className="avatar avatar--34" aria-hidden="true">
            {initialOf(toone.name)}
          </span>
        )}
        <div className="reel__names">
          <div className="reel__name ell">{toone.name}</div>
          <div className="reel__sub ell">
            {toone.handle ? `${toone.handle} · ` : ''}
            {shortAgo(toone.when)}
          </div>
        </div>
      </header>

      <div className="reel__rail">
        <LikeButton toone={toone} className="reel__act" />
        <button type="button" className="card-act reel__act ui-press" aria-label={`Comments, ${comments}`} onClick={open}>
          <CommentIcon />
          <span className="num">{comments}</span>
        </button>
        <button type="button" className="card-act reel__act ui-press" aria-label="Share" onClick={() => shareToone(toone)}>
          <ShareIcon />
          <span>Share</span>
        </button>
      </div>

      <div className="reel__info">
        <div className="reel__tags">
          <span className="reel__tag">{toone.cat}</span>
          <span className="reel__tag reel__tag--place ell">
            <PinIcon />
            <span className="ell">{toone.place}</span>
          </span>
        </div>
        <button type="button" className="reel__title" onClick={open}>
          {toone.title}
        </button>
        {toone.caption && <p className="reel__caption">{toone.caption}</p>}
        <div className="reel__player">
          <button type="button" className={playing ? 'reel__play is-on ui-press' : 'reel__play ui-press'} aria-label={playing ? `Pause ${toone.title}` : `Play ${toone.title}`} onClick={() => toggleFeed(toone)}>
            {playing ? <PauseIcon /> : <PlayIcon />}
          </button>
          <Waveform id={toone.id} bars={44} height={34} minBar={5} maxBar={30} progress={toone.dur ? elapsed / toone.dur : 0} playing={playing} onDark className="reel__wave" />
          <span className="reel__time num">
            {fmtDur(elapsed)} / {fmtDur(toone.dur)}
          </span>
        </div>
      </div>
    </article>
  )
}

export function SkeletonCard() {
  return (
    <div className="reel reel--skeleton" aria-hidden="true">
      <div className="sk sk--reel">
        <ClayCharacter species="pip" size={96} followCursor={false} />
      </div>
    </div>
  )
}
