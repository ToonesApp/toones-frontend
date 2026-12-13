import { useEffect, useState } from 'react'
import { ClayButton, IconButton, MicIcon, PauseIcon, PaperChip, PlayIcon } from '../../ui'
import { ago, fmtDur } from './format'
import { useHome, type Drop } from './homeStore'
import { isNarrow } from './layout'
import { togglePlayback } from './player'

function useNow(ms: number) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), ms)
    return () => window.clearInterval(id)
  }, [ms])
  return now
}

function Mark({ size }: { size: number }) {
  return (
    <span className="drop-mark" style={{ width: size, height: size }}>
      <MicIcon size={Math.round(size * 0.5)} />
    </span>
  )
}

function DropRows({ list, now }: { list: Drop[]; now: number }) {
  const playingId = useHome((s) => s.playing?.id ?? null)
  const show = (d: Drop) => {
    const { globe, setPanel } = useHome.getState()
    if (globe) globe.flyTo([d.lon, d.lat], Math.max(globe.zoom(), globe.fitZoom() + 1))
    if (isNarrow()) setPanel(false)
  }
  return list.map((d) => {
    const on = playingId === d.id
    return (
      <div key={d.id} className={on ? 'panel-row is-on' : 'panel-row'}>
        <button type="button" className="panel-go" aria-label={`Show ${d.title} on the globe`} onClick={() => show(d)}>
          <Mark size={32} />
          <div className="panel-go__text">
            <div className="ell panel-go__title">{d.title}</div>
            <div className="ell num panel-go__sub">
              {d.place} · {fmtDur(d.dur)} · {ago(d.when, now)}
            </div>
          </div>
        </button>
        <IconButton aria-label={`${on ? 'Pause' : 'Play'} ${d.title}`} onClick={() => togglePlayback(d)}>
          {on ? <PauseIcon /> : <PlayIcon />}
        </IconButton>
      </div>
    )
  })
}

export function DropsPanel() {
  const open = useHome((s) => s.panelOpen)
  const setPanel = useHome((s) => s.setPanel)
  const openRecord = useHome((s) => s.openRecord)
  const drops = useHome((s) => s.drops)
  const now = useNow(60_000)

  return (
    <aside id="drops-panel" className={open ? 'panel' : 'panel is-closed'} aria-label="My Toones" aria-hidden={!open} inert={!open} data-arrive="left" data-arrive-narrow="bottom">
      <PaperChip as="section" radius="card" className="panel-list">
        <div className="panel-list__head">
          <h2 className="panel-title">
            My Toones{drops.length ? <span className="panel-count num"> · {drops.length}</span> : null}
          </h2>
          <button type="button" className="ui-quiet" onClick={() => setPanel(false)}>
            Close
          </button>
        </div>
        {drops.length === 0 ? (
          <div className="panel-empty">
            <p>Nothing here yet. Your first drop earns 40 xp.</p>
            <ClayButton onClick={openRecord}>Drop your first Toone</ClayButton>
          </div>
        ) : (
          <div id="drops-list" className="panel-list__body">
            <DropRows list={drops} now={now} />
          </div>
        )}
      </PaperChip>
    </aside>
  )
}
