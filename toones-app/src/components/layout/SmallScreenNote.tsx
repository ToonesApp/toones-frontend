import { useState } from 'react'

import './smallScreenNote.css'

const SEEN = 'toones-small-screen-note'

const seen = () => {
  try {
    return sessionStorage.getItem(SEEN) === '1'
  } catch {
    return false
  }
}

/** Toones is built for big screens. On a phone-sized window we say so, and that a phone version is on the way. */
export function SmallScreenNote() {
  const [open, setOpen] = useState(() => !seen())
  if (!open) return null

  const close = () => {
    try {
      sessionStorage.setItem(SEEN, '1')
    } catch {
      /* private mode: it just shows again next visit */
    }
    setOpen(false)
  }

  return (
    <div className="small-note">
      <aside className="small-note__card" role="dialog" aria-label="Screen size">
        <h2>Toones is coming to phones soon.</h2>
        <p>For the best experience, open it on a laptop or a larger screen.</p>
        <button type="button" onClick={close}>Got it</button>
      </aside>
    </div>
  )
}
