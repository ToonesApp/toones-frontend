import { useCallback, useEffect, useRef, useState } from 'react'
import { CategoryPicker, ClayButton, PaperChip } from '../../ui'
import { getToken, uploadSound } from '../../lib/api'
import { XP_PER_DROP } from '../../lib/xp'
import { canonicalAudioSetLabel, type AudioSetLabel } from '../../lib/audioSetLabels'
import { saveClip } from '../../lib/audioStore'
import { classifySound, preloadYamnet } from '../../lib/classifySound'
import { Take } from '../../lib/take'
import { fmtDur } from './format'
import { live, spotLabel, useHome } from './homeStore'
import { stopPlayback } from './player'

const BARS = 28
const MAX_SECONDS = 60
const MIC_BLOCKED = 'Microphone is blocked here, so this take is a stand-in sound.'
const DEFAULT_CAT: AudioSetLabel = 'Music'

type Phase = 'idle' | 'rec' | 'done'

export function RecordDialog() {
  const open = useHome((s) => s.recordOpen)
  return open ? <RecordDialogBody /> : null
}

function RecordDialogBody() {
  const spot = useHome((s) => s.spot)
  const close = useHome((s) => s.closeRecord)
  const [phase, setPhase] = useState<Phase>('idle')
  const [meter, setMeter] = useState<number[]>([])
  const [seconds, setSeconds] = useState(0)
  const [note, setNote] = useState('')
  const [title, setTitle] = useState('')
  const [cat, setCat] = useState<AudioSetLabel>(DEFAULT_CAT)
  const [guess, setGuess] = useState<string | null>(null)
  const [guessing, setGuessing] = useState(false)
  const [busy, setBusy] = useState(false)
  const take = useRef<Take | null>(null)
  const result = useRef<{ blob: Blob | null; dur: number } | null>(null)
  const tick = useRef(0)
  const startRef = useRef<HTMLButtonElement>(null)
  const stopRef = useRef<HTMLButtonElement>(null)
  const titleRef = useRef<HTMLInputElement>(null)
  const classifyGen = useRef(0)

  const endTick = () => {
    window.clearInterval(tick.current)
    live.recording = false
    live.level = 0
  }

  const cancel = useCallback(() => {
    endTick()
    take.current?.cancel()
    take.current = null
    close()
  }, [close])

  useEffect(() => {
    stopPlayback()
    preloadYamnet()
    const { spot: s, globe } = useHome.getState()
    if (s) globe?.flyTo([s.lon, s.lat])
    startRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancel()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      endTick()
      take.current?.cancel()
    }
  }, [cancel])

  useEffect(() => {
    if (phase === 'rec') stopRef.current?.focus()
    if (phase === 'done') titleRef.current?.focus()
    if (phase === 'idle') startRef.current?.focus()
  }, [phase])

  const finish = async () => {
    const t = take.current
    if (!t) return
    endTick()
    const dur = Math.max(1, Math.round(t.seconds()))
    const blob = await t.stop()
    take.current = null
    result.current = { blob, dur }
    setSeconds(dur)
    setGuess(null)
    setPhase('done')
    if (!blob) return
    const gen = ++classifyGen.current
    setGuessing(true)
    try {
      const classified = await classifySound(blob)
      if (gen !== classifyGen.current) return
      if (classified.best) setGuess(classified.best.label)
      if (classified.category) setCat(classified.category)
    } catch {
      if (gen === classifyGen.current) setGuess(null)
    } finally {
      if (gen === classifyGen.current) setGuessing(false)
    }
  }
  const finishRef = useRef(finish)
  useEffect(() => {
    finishRef.current = finish
  })

  const start = async () => {
    const t = new Take()
    take.current = t
    const ok = await t.start()
    if (take.current !== t) return t.cancel()
    setNote(ok ? '' : MIC_BLOCKED)
    setMeter([])
    setSeconds(0)
    setPhase('rec')
    live.recording = true
    tick.current = window.setInterval(() => {
      const lv = t.level()
      live.level = lv
      setMeter((m) => [...m, lv].slice(-BARS))
      const s = t.seconds()
      setSeconds(s)
      if (s >= MAX_SECONDS) void finishRef.current()
    }, 70)
  }

  const redo = () => {
    classifyGen.current += 1
    result.current = null
    setGuess(null)
    setGuessing(false)
    setMeter([])
    setSeconds(0)
    setPhase('idle')
  }

  const onTitle = (v: string) => {
    setTitle(v)
    for (const d of useHome.getState().drops) if (Math.random() < 0.3) live.hops.add(d.id)
  }

  const drop = async () => {
    const r = result.current
    const s = useHome.getState().spot
    const category = canonicalAudioSetLabel(cat) ?? DEFAULT_CAT
    if (!r || !s || busy) return
    setBusy(true)
    const name = title.trim() || 'Untitled Toone'
    let id: string = crypto.randomUUID()
    let shared = false
    let serverXp: number | null = null
    if (r.blob && getToken()) {
      try {
        const res = await uploadSound({ audio: r.blob, title: name, category, lon: s.lon, lat: s.lat, durationSec: r.dur, placeName: spotLabel(s) })
        id = res.sound.id
        serverXp = res.xp
        shared = true
      } catch {
        /* kept on this device below */
      }
    }
    if (r.blob) await saveClip(id, r.blob).catch(() => undefined)
    const home = useHome.getState()
    const d = home.addDrop({ id, title: name, cat: category, dur: r.dur, lon: s.lon, lat: s.lat, standIn: !r.blob })
    live.popped.set(d.id, performance.now())
    if (shared && serverXp !== null) {
      const { level, levelledUp } = home.setXp(serverXp)
      home.flash(levelledUp ? `Dropped in ${d.place} · Lv ${level}` : `Dropped in ${d.place} · +${XP_PER_DROP} xp`)
    } else {
      home.flash(r.blob ? (getToken() ? 'Couldn’t share it, so it’s saved on this device only' : 'Saved on this device. Sign in to share it.') : `Dropped in ${d.place}`)
    }
    const g = home.globe
    if (g) g.flyTo([d.lon, d.lat], Math.max(g.zoom(), g.fitZoom() + 0.6))
  }

  const bars = Array.from({ length: BARS }, (_, i) => meter[i - (BARS - meter.length)])

  return (
    <div className="rec-scrim" onPointerDown={(e) => e.target === e.currentTarget && cancel()}>
      <PaperChip radius="dialog" className="rec" role="dialog" aria-modal="true" aria-labelledby="rec-title">
        <div className="rec__head">
          <div className="rec__titles">
            <div className="kicker ell">{spot ? `Pinned at ${spotLabel(spot)}` : 'Pinned here'}</div>
            <h2 id="rec-title">Drop a Toone</h2>
          </div>
          <button type="button" className="ui-quiet" onClick={cancel}>
            Close
          </button>
        </div>

        <div className="rec__well">
          <div className="rec__timer num" aria-live="off">
            {fmtDur(seconds)}
          </div>
          <div className="rec__meter" aria-hidden="true">
            {bars.map((v, i) => (
              <span key={i} className={v == null ? 'rec__bar' : 'rec__bar is-on'} style={{ height: Math.max(4, Math.round((v ?? 0) * 40)) }} />
            ))}
          </div>
        </div>
        {note && <p className="rec__note">{note}</p>}

        {phase === 'idle' && (
          <ClayButton ref={startRef} block onClick={start}>
            Record
          </ClayButton>
        )}
        {phase === 'rec' && (
          <ClayButton ref={stopRef} variant="ink" block onClick={finish}>
            Stop
          </ClayButton>
        )}
        {phase === 'done' && (
          <div className="rec__done">
            <label className="ui-field">
              Title
              <input ref={titleRef} className="ui-input" type="text" maxLength={48} placeholder="What is this place saying?" value={title} onChange={(e) => onTitle(e.target.value)} />
            </label>
            <div className="rec__cats-wrap">
              <div className="rec__label">Category</div>
              {(guessing || guess) && (
                <p className="rec__guess" aria-live="polite">
                  {guessing ? 'Listening…' : `Sounds like ${guess}`}
                </p>
              )}
              <CategoryPicker value={cat} onChange={setCat} disabled={guessing} />
            </div>
            <div className="rec__actions">
              <ClayButton variant="ghost" onClick={redo}>
                Redo
              </ClayButton>
              <ClayButton onClick={drop} disabled={busy || guessing}>
                {busy ? 'Dropping…' : 'Drop on globe'}
              </ClayButton>
            </div>
          </div>
        )}
      </PaperChip>
    </div>
  )
}
