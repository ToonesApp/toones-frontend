import { create } from 'zustand'
import { countryAt, nearCity, type LngLat, type SearchResult } from '../../lib/geo'
import { KEYS, read, readJSON, write, writeJSON } from '../../lib/storage'
import { levelFromXp } from '../../lib/xp'
import { canonicalAudioSetLabel } from '../../lib/audioSetLabels'
import { initialPanelOpen } from './layout'
import { getSounds, getToken, me, recordListen, setToken, type ApiSound } from '../../lib/api'

export type Drop = {
  id: string
  title: string
  /** AudioSet class display name. */
  cat: string
  /** Seconds. */
  dur: number
  when: number
  lon: number
  lat: number
  /** Country name, or "Open water". */
  place: string
  listened?: boolean
  /** True when the mic was blocked and playback synthesizes a stand-in. */
  standIn?: boolean
  /** Streamed from the server when there's no clip saved on this device. */
  audioUrl?: string
}

export type Spot = { lon: number; lat: number; place: string; city: string | null }
export type Layers = { labels: boolean; borders: boolean; sun: boolean; spin: boolean }
export type User = { name: string; email: string }

/** Imperative camera controls, registered by the Globe once the map exists. */
export type GlobeApi = {
  flyTo: (center: LngLat, zoom?: number) => void
  fitBounds: (bounds: [LngLat, LngLat]) => void
  zoomBy: (delta: number) => void
  wholeEarth: () => void
  center: () => LngLat
  zoom: () => number
  /** Zoom at which the whole Earth fits its HUD-free box. */
  fitZoom: () => number
}

type HomeState = {
  user: User
  drops: Drop[]
  /** Everyone's Toones from the server, shown on the globe but not counted as yours. */
  world: Drop[]
  xp: number
  listens: number
  panelOpen: boolean
  panelTab: 'drops' | 'places'
  spot: Spot | null
  /** Place under the globe center, for the hint pill. */
  looking: { lon: number; lat: number; label: string } | null
  playing: { id: string; elapsed: number } | null
  recordOpen: boolean
  layers: Layers
  toast: { id: number; text: string } | null
  globe: GlobeApi | null

  setGlobe: (g: GlobeApi | null) => void
  loadWorld: () => Promise<void>
  setPanel: (open: boolean) => void
  setPanelTab: (t: 'drops' | 'places') => void
  selectSpot: (lon: number, lat: number) => void
  clearSpot: () => void
  setLooking: (lon: number, lat: number, label: string) => void
  setLayer: (k: keyof Layers, on: boolean) => void
  openRecord: () => void
  closeRecord: () => void
  addDrop: (d: Omit<Drop, 'id' | 'when' | 'place'> & { id?: string }) => Drop
  markListened: (id: string) => void
  /** Takes a deleted Toone off the globe and this device's list. */
  removeDrop: (id: string) => void
  setPlaying: (p: HomeState['playing']) => void
  setXp: (xp: number) => { level: number; levelledUp: boolean }
  hydrate: () => Promise<void>
  flash: (text: string) => void
  goTo: (r: SearchResult) => void
  signOut: () => void
}

const DEFAULT_LAYERS: Layers = { labels: true, borders: true, sun: true, spin: true }

function spotAt(lon: number, lat: number): Spot {
  return { lon, lat, place: countryAt(lon, lat) ?? 'Open water', city: nearCity(lon, lat) }
}

function fromApi(s: ApiSound): Drop {
  return {
    id: s.id,
    title: s.title,
    cat: canonicalAudioSetLabel(s.category) ?? s.category,
    dur: s.durationSec,
    when: Date.parse(s.createdAt) || Date.now(),
    lon: s.lon,
    lat: s.lat,
    place: s.placeName || countryAt(s.lon, s.lat) || 'Open water',
    listened: s.listened,
    audioUrl: s.audioUrl || undefined,
  }
}

/** Your drops plus server Toones that aren't already among them. */
export function globeDrops(s: Pick<HomeState, 'drops' | 'world'>): Drop[] {
  if (!s.world.length) return s.drops
  const ids = new Set(s.drops.map((d) => d.id))
  return [...s.drops, ...s.world.filter((d) => !ids.has(d.id))]
}

export const findDrop = (s: Pick<HomeState, 'drops' | 'world'>, id: string) => s.drops.find((d) => d.id === id) ?? s.world.find((d) => d.id === id)

export const spotLabel = (s: Pick<Spot, 'place' | 'city'>) => (s.city && s.city !== s.place ? `${s.city}, ${s.place}` : s.place)

export const useHome = create<HomeState>()((set, get) => ({
  user: readJSON<User>(KEYS.user, { name: '', email: '' }),
  drops: readJSON<Drop[]>(KEYS.drops, []).map((d) => ({ ...d, cat: canonicalAudioSetLabel(d.cat) ?? d.cat })),
  world: [],
  xp: Number(read(KEYS.xp) ?? 0) || 0,
  listens: Number(read(KEYS.listens) ?? 0) || 0,
  panelOpen: initialPanelOpen(),
  panelTab: 'drops',
  spot: null,
  looking: null,
  playing: null,
  recordOpen: false,
  layers: { ...DEFAULT_LAYERS, ...readJSON<Partial<Layers>>(KEYS.layers, {}) },
  toast: null,
  globe: null,

  setGlobe: (globe) => set({ globe }),

  loadWorld: async () => {
    try {
      const { sounds } = await getSounds({ limit: 50 })
      set({ world: sounds.map(fromApi) })
    } catch {
      // The globe still shows this device's drops
    }
  },

  setPanel: (panelOpen) => set({ panelOpen }),
  setPanelTab: (panelTab) => set({ panelTab }),
  selectSpot: (lon, lat) => set({ spot: spotAt(lon, lat) }),
  clearSpot: () => set({ spot: null }),
  setLooking: (lon, lat, label) => set({ looking: { lon, lat, label } }),
  setLayer: (k, on) => {
    const layers = { ...get().layers, [k]: on }
    writeJSON(KEYS.layers, layers)
    set({ layers })
  },

  openRecord: () => {
    const { spot, globe } = get()
    if (!spot && globe) {
      const [lon, lat] = globe.center()
      set({ spot: spotAt(lon, lat) })
    }
    set({ recordOpen: true })
  },
  closeRecord: () => set({ recordOpen: false }),

  addDrop: (input) => {
    const { drops } = get()
    const drop: Drop = {
      ...input,
      cat: canonicalAudioSetLabel(input.cat) ?? input.cat,
      id: input.id ?? crypto.randomUUID(),
      when: Date.now(),
      place: countryAt(input.lon, input.lat) ?? 'Open water',
    }
    const next = [drop, ...drops]
    writeJSON(KEYS.drops, next)
    set({ drops: next, spot: null, recordOpen: false })
    return drop
  },

  markListened: (id) => {
    const { drops, world, listens } = get()
    const first = drops.find((d) => d.id === id && !d.listened)
    const other = first || drops.some((d) => d.id === id) ? undefined : world.find((d) => d.id === id && !d.listened)
    const nextDrops = first ? drops.map((d) => (d.id === id ? { ...d, listened: true } : d)) : drops
    const nextWorld = other ? world.map((d) => (d.id === id ? { ...d, listened: true } : d)) : world
    writeJSON(KEYS.drops, nextDrops)
    write(KEYS.listens, String(listens + 1))
    set({ drops: nextDrops, world: nextWorld, listens: listens + 1 })
    if ((first || other) && getToken()) recordListen(id).then((res) => get().setXp(res.xp)).catch(() => undefined)
  },

  removeDrop: (id) => {
    const drops = get().drops.filter((d) => d.id !== id)
    writeJSON(KEYS.drops, drops)
    set({ drops, world: get().world.filter((d) => d.id !== id) })
  },

  setPlaying: (playing) => set({ playing }),

  setXp: (xp) => {
    const prev = get().xp
    write(KEYS.xp, String(xp))
    set({ xp })
    return { level: levelFromXp(xp), levelledUp: levelFromXp(xp) > levelFromXp(prev) }
  },

  hydrate: async () => {
    if (!getToken()) return
    try {
      const user = await me()
      get().setXp(user.xp)
    } catch {
      /* offline or signed out — keep the cached value */
    }
  },

  flash: (text) => {
    const id = Date.now()
    set({ toast: { id, text } })
    setTimeout(() => {
      if (get().toast?.id === id) set({ toast: null })
    }, 2600)
  },

  goTo: (r) => {
    const { globe } = get()
    if (!globe) return
    if (r.kind === 'city') {
      globe.flyTo(r.center, 7)
      set({ spot: spotAt(r.center[0], r.center[1]) })
    } else if (r.bounds) globe.fitBounds(r.bounds)
    else globe.flyTo(r.center, 4)
  },

  signOut: () => {
    write(KEYS.user, null)
    setToken(null)
    set({ user: { name: '', email: '' } })
  },
}))

/** Mutable per-frame signals the globe overlay reads without re-rendering React. */
export const live = {
  /** 0..1 audio level while recording or playing. */
  level: 0,
  recording: false,
  /** Drop id → performance.now() when it was added, for the pop-in. */
  popped: new Map<string, number>(),
  /** Drop id → requested hop (consumed by the overlay). */
  hops: new Set<string>(),
}

export const displayName = (u: User) => u.name.trim() || (u.email ? u.email.split('@')[0] : '') || 'Local explorer'