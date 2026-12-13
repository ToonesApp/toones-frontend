import { useEffect, useState } from 'react'
import { CloseIcon, IconButton, MicIcon, PauseIcon, PaperChip, PinIcon } from '../../../ui'
import { coordText, localTime } from '../../../lib/geo'
import { fmtDur } from '../format'
import { findDrop, spotLabel, useHome } from '../homeStore'
import { stopPlayback } from '../player'

function Player() {
  const playing = useHome((s) => s.playing)
  const drop = useHome((s) => (s.playing ? findDrop(s, s.playing.id) : undefined))
  if (!playing || !drop) return null
  const elapsed = Math.min(playing.elapsed, drop.dur)
  return (
    <PaperChip className="hud-player">
      <span className="drop-mark" style={{ width: 36, height: 36 }}>
        <MicIcon size={18} />
      </span>
      <div className="hud-player__body">
        <div className="hud-player__line">
          <span className="ell hud-player__title">{drop.title}</span>
          <span className="num hud-muted">
            {fmtDur(elapsed)} / {fmtDur(drop.dur)}
          </span>
        </div>
        <div className="hud-bar">
          <div className="hud-bar__fill hud-bar__fill--live" style={{ width: `${(elapsed / Math.max(1, drop.dur)) * 100}%` }} />
        </div>
      </div>
      <IconButton aria-label="Pause" onClick={stopPlayback}>
        <PauseIcon />
      </IconButton>
    </PaperChip>
  )
}

/** Re-renders once a minute so local times stay current. */
function useMinute() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(id)
  }, [])
  return now
}

/** The chosen spot as a small pill. The mic records there; the cross clears it. */
function SpotPill() {
  const spot = useHome((s) => s.spot)
  const clearSpot = useHome((s) => s.clearSpot)
  const now = useMinute()
  if (!spot) return null
  return (
    <PaperChip className="hud-spot" title={`${coordText(spot.lon, spot.lat)} · ${localTime(spot.lon, now)} local`}>
      <PinIcon size={16} />
      <span className="ell hud-spot__name">{spotLabel(spot)}</span>
      <button type="button" className="hud-spot__clear ui-press" aria-label="Clear the chosen spot" onClick={clearSpot}>
        <CloseIcon size={14} />
      </button>
    </PaperChip>
  )
}

export function BottomBar() {
  const hasSpot = useHome((s) => s.spot !== null)
  return (
    <div className="hud-bottom" data-arrive="bottom">
      <Player />
      {hasSpot && <SpotPill />}
    </div>
  )
}
