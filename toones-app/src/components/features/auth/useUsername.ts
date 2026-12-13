import { useEffect, useState } from 'react'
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
  // The answer from the server, tagged with the handle it was for, so a stale answer is never shown for a newer handle
  const [answer, setAnswer] = useState<{ name: string; status: 'available' | 'taken' | 'reserved' | 'error' } | null>(null)
  const typed: UsernameStatus | null = username.length === 0 ? 'empty' : username.length < MIN ? 'short' : null

  useEffect(() => {
    if (typed) return
    let current = true
    const timer = window.setTimeout(() => {
      checkUsername(username).then(
        (r) => current && setAnswer({ name: username, status: r.available ? 'available' : r.reason === 'reserved' ? 'reserved' : 'taken' }),
        () => current && setAnswer({ name: username, status: 'error' }),
      )
    }, DEBOUNCE_MS)

    return () => {
      current = false
      window.clearTimeout(timer)
    }
  }, [username, typed])

  const status: UsernameStatus = typed ?? (answer?.name === username ? answer.status : 'checking')
  return { status, ok: status === 'available' }
}
