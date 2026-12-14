import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { PaperChip } from './PaperChip'

type Props = {
  open: boolean
  title: string
  body: string
  confirmLabel: string
  /** Shows a password box; the typed value is passed to onConfirm. */
  passwordHint?: string
  busy?: boolean
  error?: string | null
  onConfirm: (password: string) => void
  onCancel: () => void
}

/** A centred "are you sure" for things that cannot be undone. Esc or the backdrop cancels. */
export function ConfirmDialog(props: Props) {
  // Mounted only while open, so the password field starts empty every time.
  return props.open ? <ConfirmCard {...props} /> : null
}

function ConfirmCard({ title, body, confirmLabel, passwordHint, busy, error, onConfirm, onCancel }: Props) {
  const titleId = useId()
  const cancelRef = useRef<HTMLButtonElement>(null)
  const [password, setPassword] = useState('')

  useEffect(() => {
    cancelRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onCancel()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onCancel])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!busy) onConfirm(password)
  }

  return (
    <div className="confirm" onClick={() => !busy && onCancel()}>
      <PaperChip radius="dialog" className="confirm__card" role="alertdialog" aria-modal="true" aria-labelledby={titleId} onClick={(e) => e.stopPropagation()}>
        <form onSubmit={submit}>
          <h2 id={titleId}>{title}</h2>
          <p>{body}</p>
          {passwordHint !== undefined && (
            <label className="confirm__field">
              <span>{passwordHint}</span>
              <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
          )}
          {error && <p className="confirm__error" role="alert">{error}</p>}
          <div className="confirm__actions">
            <button ref={cancelRef} type="button" className="ui-btn ui-press ui-btn--ghost" onClick={onCancel} disabled={busy}>Cancel</button>
            <button type="submit" className="ui-btn ui-press confirm__danger" disabled={busy}>{busy ? 'Deleting…' : confirmLabel}</button>
          </div>
        </form>
      </PaperChip>
    </div>
  )
}
