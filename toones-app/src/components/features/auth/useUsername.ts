import { useEffect, useRef, useState } from 'react'
import { checkUsername } from '../../lib/api'

/** The live state of the handle field: what to show beneath it on the identity step. */
export type UsernameStatus = 'empty' | 'short' | 'checking' | 'available' | 'taken' | 'reserved' | 'error'

const MIN = 3
const MAX = 24
const DEBOUNCE_MS = 450

/** Keeps only handle-legal characters: lowercase letters, digits and underscores. */
export function cleanHandle(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, MAX)
}

/** A first-guess handle from a name or email local-part, for the suggest-then-edit flow. */
export function suggestHandle(seed: string): string {
  const base = cleanHandle(seed.split('@')[0] ?? '').replace(/^_+|_+$/g, '')
  return base.length >= MIN ? base : ''
}

/**
 * Debounced availability check for `username` (already cleaned to legal characters).
 * Returns the current status and whether it's safe to continue (an available handle).
 */
export function useUsername(username: string): { status: UsernameStatus; ok: boolean } {
  const [status, setStatus] = useState<UsernameStatus>('empty')
  const latest = useRef(0)

  useEffect(() => {
    if (username.length === 0) {
      setStatus('empty')
      return
    }
    if (username.length < MIN) {
      setStatus('short')
      return
    }

    setStatus('checking')
    const token = ++latest.current
    const timer = window.setTimeout(() => {
      checkUsername(username).then(
        (r) => {
          if (token !== latest.current) return
          setStatus(r.available ? 'available' : r.reason === 'reserved' ? 'reserved' : 'taken')
        },
        () => {
          if (token !== latest.current) return
          setStatus('error')
        },
      )
    }, DEBOUNCE_MS)

    return () => window.clearTimeout(timer)
  }, [username])

  return { status, ok: status === 'available' }
}
