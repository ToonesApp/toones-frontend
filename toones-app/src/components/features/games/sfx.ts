/** Small synthesized sound effects for the games, so there are no files to load. They stay quiet when the games are muted. */
let ctx: AudioContext | null = null

function context() {
  if (typeof window === 'undefined') return null
  ctx ??= new (window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

function note(freq: number, start: number, length: number, volume = 0.07, type: OscillatorType = 'sine') {
  const c = context()
  if (!c) return
  const osc = c.createOscillator()
  const gain = c.createGain()
  const t = c.currentTime + start
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
  osc.connect(gain).connect(c.destination)
  osc.start(t)
  osc.stop(t + length + 0.02)
}

const STEPS = [0, 2, 4, 7, 9, 12] // a major scale climb, so a streak sounds like it is going somewhere
const root = 523.25 // C5
const hz = (semi: number) => root * 2 ** (semi / 12)

/** A bright two-note chime that climbs with the streak. */
export function playRight(streak: number, muted: boolean) {
  if (muted) return
  const step = STEPS[Math.min(streak, STEPS.length - 1)]
  note(hz(step), 0, 0.22)
  note(hz(step + 7), 0.09, 0.3)
}

/** A soft, low double-step down; gentle rather than harsh. */
export function playWrong(muted: boolean) {
  if (muted) return
  note(hz(-5), 0, 0.2, 0.06, 'triangle')
  note(hz(-9), 0.12, 0.32, 0.06, 'triangle')
}

/** A short tick for the last few seconds of a round. */
export function playTick(muted: boolean) {
  if (muted) return
  note(hz(12), 0, 0.05, 0.035, 'square')
}

/** A little fanfare for a finished run that went well. */
export function playFinish(muted: boolean) {
  if (muted) return
  ;[0, 4, 7, 12].forEach((s, n) => note(hz(s), n * 0.1, 0.35))
}
