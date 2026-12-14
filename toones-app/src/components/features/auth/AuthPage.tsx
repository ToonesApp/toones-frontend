import { startTransition, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { backgroundCss, DEFAULT_LOOK, GLASSES, HAIR, HATS, isUnlocked, OUTFITS, randomLook, sanitizeLook, SPECIES_OPTIONS, type Look, type Option, type Progress } from '../../characters/avatar'
import { lookDataUrl } from '../../characters/avatarImage'
import { prefersReducedMotion } from '../../characters/clay'
import { ClayCharacter } from '../../characters/ClayCharacter'
import { useLooks } from '../../characters/lookStore'
import { ClayButton, EyeIcon, EyeOffIcon, NightToggle, PaperChip, SegmentedTabs } from '../../ui'
import { ApiError, googleLogin, health, login, register, saveLook, setToken, type AuthResult } from '../../lib/api'
import { GOOGLE_CLIENT_ID } from '../../lib/google'
import { KEYS, write, writeJSON } from '../../lib/storage'
import { AuthScene } from './AuthScene'
import { GoogleSignIn } from './GoogleSignIn'
import type { AuthMode, AuthSceneEngine } from './sceneEngine'
import { cleanHandle, suggestHandle, useUsername } from './useUsername'
import { type AuthError, type AuthField } from './validate'
import './auth.css'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MIN_PASSWORD = 8

/** A brand-new account: level 1, no badges. Gates which character pieces a random look may use. */
const NEW_USER: Progress = { level: 1, badges: [] }

/** The short dress-up on the character beat; the full editor lives on the profile. */
const PARTS = [
  { value: 'hat', label: 'Hat', opts: HATS },
  { value: 'glasses', label: 'Glasses', opts: GLASSES },
  { value: 'outfit', label: 'Outfit', opts: OUTFITS },
  { value: 'hair', label: 'Hair', opts: HAIR },
] as const
type PartId = (typeof PARTS)[number]['value']
const PART_TABS = PARTS.map(({ value, label }) => ({ value, label }))

/** The same character with nothing on: every accessory off, default face and backdrop. */
const bare = (species: Look['species']): Look => ({ ...DEFAULT_LOOK, species })
const isBare = (look: Look) => (Object.keys(DEFAULT_LOOK) as (keyof Look)[]).every((k) => look[k] === bare(look.species)[k])

const IN_COPY = {
  kicker: 'Welcome back',
  title: 'Pick up where you left off.',
  lede: 'Your drops, your friends, your footprints are waiting.',
} as const

/** One screen of copy per sign-up beat: account → name + handle → character → claim. */
const UP_COPY = [
  { kicker: 'New here', title: 'Make your account.', lede: "An email and a password — that's the whole gate." },
  { kicker: 'Say hello', title: 'Who are you?', lede: "A name friends know you by, and a handle that's yours." },
  { kicker: 'Your face', title: 'Make your Toone.', lede: 'Choose a character, then dress it up. You can change it any time.' },
  { kicker: "You're in", title: 'Welcome aboard.', lede: 'Your spot is claimed. Time to leave your first sound.' },
] as const

const UP_CTA = ['Continue', 'Create account', 'Looks good', 'Enter Toones'] as const
const LAST_STEP = UP_COPY.length - 1

const TABS = [
  { value: 'in', label: 'Sign in', controls: 'auth-form' },
  { value: 'up', label: 'Sign up', controls: 'auth-form' },
] as const

const HANDLE_HINT: Record<string, string> = {
  short: 'A little longer — at least 3 characters.',
  checking: 'Checking…',
  taken: 'Taken — try another.',
  reserved: "That one's reserved.",
  error: "Couldn't check that right now.",
}

type Values = { name: string; email: string; password: string; username: string }

export default function AuthPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [mode, setMode] = useState<AuthMode>(() => (params.get('mode') === 'signup' || window.location.hash === '#signup' ? 'up' : 'in'))
  const [step, setStep] = useState(0)
  const [values, setValues] = useState<Values>({ name: '', email: '', password: '', username: '' })
  const [handleEdited, setHandleEdited] = useState(false)
  const [look, setLook] = useState<Look>(DEFAULT_LOOK)
  const [reaction, setReaction] = useState(0)
  const [session, setSession] = useState<AuthResult | null>(null)
  const [show, setShow] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [pending, setPending] = useState(false)
  const [serverError, setServerError] = useState<AuthError | null>(null)

  const engine = useRef<AuthSceneEngine | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const fieldRefs = useRef<Record<AuthField, HTMLInputElement | null>>({ name: null, email: null, password: null })
  const modeReady = useRef(false)

  const up = mode === 'up'
  const { status: handleStatus, ok: handleOk } = useUsername(up ? values.username : '')
  const typed = values.name.length + values.email.length + values.username.length

  // The API sleeps when idle; waking it as the page opens means the first handle check isn't slow
  useEffect(() => { health().catch(() => {}) }, [])

  useEffect(() => {
    engine.current?.setMode(mode, modeReady.current)
    modeReady.current = true
  }, [mode])

  useEffect(() => {
    engine.current?.setTypedLength(typed)
  }, [typed])

  useEffect(() => {
    engine.current?.setShowPassword(show)
  }, [show])

  const changeMode = (next: AuthMode) => {
    if (next === mode) return
    setMode(next)
    setStep(0)
    setServerError(null)
  }

  const onChange = (field: keyof Values) => (e: ChangeEvent<HTMLInputElement>) => {
    const value = field === 'username' ? cleanHandle(e.target.value) : e.target.value
    if (field === 'username') setHandleEdited(true)
    setValues((v) => ({ ...v, [field]: value }))
    setServerError(null)
    engine.current?.keystroke()
  }

  const [part, setPart] = useState<PartId>('hat')
  const partOptions = useMemo(() => (PARTS.find((p) => p.value === part)?.opts ?? HATS).filter((o) => isUnlocked(o, NEW_USER)), [part])

  const changeLook = (patch: Partial<Look>) => {
    setLook((l) => ({ ...l, ...patch }))
    setReaction((n) => n + 1)
  }

  const finish = (user: { name: string; email: string }, result?: AuthResult, chosen?: Look) => {
    if (leaving) return
    writeJSON(KEYS.user, user)
    setToken(result?.token ?? null)
    if (result) write(KEYS.xp, String(result.user.xp))
    // The server's copy wins, so the same character follows the account to any device
    const look = chosen ?? (result?.user.look ? sanitizeLook(result.user.look) : null)
    if (look) useLooks.getState().save(user.email, look)
    write(KEYS.arrive, '1')
    if (!engine.current || prefersReducedMotion()) return navigate('/home')
    const home = import('../home/HomePage')
    const go = () => void home.then(() => startTransition(() => navigate('/home')), () => navigate('/home'))
    ;(document.activeElement as HTMLElement | null)?.blur()
    window.scrollTo(0, 0)
    engine.current.leave(go)
    setLeaving(true)
  }

  const fail = (problem: AuthError) => {
    setServerError(problem)
    engine.current?.error()
    fieldRefs.current[problem.field]?.focus()
  }

  // Signs the account into being once we have a name + handle, then moves on to the character beat.
  const createAccount = async () => {
    setPending(true)
    try {
      const result = await register({
        email: values.email.trim(),
        displayName: values.name.trim(),
        password: values.password,
        username: values.username,
      })
      setToken(result.token)
      setSession(result)
      setStep(2)
      engine.current?.keystroke()
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0
      const message = err instanceof Error ? err.message : 'Something went wrong. Try again.'
      // A 409 can be either field; the handle was just checked free, so an email clash is far likelier.
      if (status === 409 && /username/i.test(message)) {
        fail({ field: 'name', message: 'That username was just taken. Pick another.' })
      } else if (status === 409 || /email/i.test(message)) {
        setStep(0)
        fail({ field: 'email', message: 'That email is already in use.' })
      } else {
        fail({ field: 'email', message })
      }
    } finally {
      setPending(false)
    }
  }

  // The character beat: persist the look (locally now, to the account in the background) and celebrate.
  const saveCharacter = () => {
    if (!session) return setStep(2)
    useLooks.getState().save(session.user.email, look)
    saveLook(look).catch(() => {})
    setStep(3)
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (pending || leaving) return
    setServerError(null)

    if (!up) {
      if (!EMAIL.test(values.email)) return fail({ field: 'email', message: 'That email does not look right.' })
      if (!values.password) return fail({ field: 'password', message: 'Enter your password.' })
      setPending(true)
      try {
        const result = await login({ emailOrUsername: values.email.trim(), password: values.password })
        finish({ name: result.user.displayName, email: result.user.email }, result)
      } catch (err) {
        const status = err instanceof ApiError ? err.status : 0
        const message = err instanceof Error ? err.message : 'Something went wrong. Try again.'
        fail(status === 401 ? { field: 'password', message: 'Wrong email or password.' } : { field: 'email', message })
      } finally {
        setPending(false)
      }
      return
    }

    // Sign-up beats
    if (step === 0) {
      if (!EMAIL.test(values.email)) return fail({ field: 'email', message: 'That email does not look right.' })
      if (values.password.length < MIN_PASSWORD) return fail({ field: 'password', message: `Use at least ${MIN_PASSWORD} characters.` })
      if (!handleEdited && !values.username) {
        const suggestion = suggestHandle(values.name || values.email)
        if (suggestion) setValues((v) => ({ ...v, username: suggestion }))
      }
      setStep(1)
    } else if (step === 1) {
      if (!values.name.trim()) return fail({ field: 'name', message: 'Add a name so friends recognise your Toones.' })
      // 'error' means the advisory check couldn't run; let register be the real guard rather than trap the user.
      if (!handleOk && handleStatus !== 'error') return fail({ field: 'name', message: 'Pick a handle that is still free.' })
      await createAccount()
    } else if (step === 2) {
      saveCharacter()
    } else if (session) {
      finish({ name: session.user.displayName, email: session.user.email }, session, look)
    }
  }

  const onGoogle = async (credential: string) => {
    if (pending || leaving) return
    setServerError(null)
    setPending(true)
    try {
      const result = await googleLogin(credential)
      if (up) {
        // Google hands us a name and a generated handle, so skip straight to the character beat.
        setToken(result.token)
        setSession(result)
        if (result.user.look) setLook(sanitizeLook(result.user.look))
        setStep(2)
      } else {
        finish({ name: result.user.displayName, email: result.user.email }, result)
      }
    } catch (err) {
      fail({ field: 'email', message: err instanceof Error ? err.message : 'Google sign-in failed. Try again.' })
    } finally {
      setPending(false)
    }
  }

  const invalid = (field: AuthField) => serverError?.field === field
  const onFieldFocus = () => engine.current?.setFocus('field')
  const onPasswordFocus = () => engine.current?.setFocus('pw')
  const onBlur = () => engine.current?.setFocus('')

  const copy = up ? UP_COPY[step] : IN_COPY
  const title = up && step === LAST_STEP && session ? `Welcome, ${session.user.displayName.split(' ')[0]}.` : copy.title
  const cta = up ? UP_CTA[step] : 'Sign in'
  const busyLabel = up ? 'Creating account…' : 'Signing in…'
  const showAside = !up || step === 0 // email/password beat and sign-in share the Google + swap footer
  const canContinue = up && step === 1 ? Boolean(values.name.trim()) && (handleOk || handleStatus === 'error') : true
  const { species, ...dress } = look

  return (
    <div className={leaving ? 'auth is-leaving' : 'auth'} inert={leaving}>
      <header className="auth-header">
        <Link to="/" className="brand-wordmark" aria-label="TOONES, home">TOONES</Link>
        <Link to="/" className="ui-quiet auth-back">Back to home</Link>
      </header>

      <AuthScene engineRef={engine} formRef={formRef} />

      <main className="auth-main">
        <div className="auth-stack">
          <SegmentedTabs aria-label="Sign in or sign up" className="auth-tabs" value={mode} onChange={changeMode} options={TABS} />
          <PaperChip as="form" id="auth-form" radius="card" className="auth-card" ref={formRef} onSubmit={onSubmit} noValidate>
            {up && (
              <div className="auth-progress" aria-hidden="true">
                {UP_COPY.map((_, i) => (
                  <span key={i} className={i === step ? 'is-on' : i < step ? 'is-done' : undefined} />
                ))}
              </div>
            )}

            <div className="auth-intro">
              <div className="kicker">{copy.kicker}</div>
              <h1>{title}</h1>
              <p>{copy.lede}</p>
            </div>

            {/* Sign in, or the account beat of sign up: email + password */}
            {(!up || step === 0) && (
              <>
                <label className="ui-field">
                  Email
                  <input
                    ref={(el) => { fieldRefs.current.email = el }}
                    className="ui-input"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@somewhere.com"
                    value={values.email}
                    onChange={onChange('email')}
                    aria-invalid={invalid('email')}
                    aria-describedby={invalid('email') ? 'auth-error' : undefined}
                    onFocus={onFieldFocus}
                    onBlur={onBlur}
                  />
                </label>

                <div className="ui-field">
                  <label htmlFor="auth-pw">Password</label>
                  <div className="auth-pw">
                    <input
                      ref={(el) => { fieldRefs.current.password = el }}
                      id="auth-pw"
                      className="ui-input"
                      name="password"
                      type={show ? 'text' : 'password'}
                      autoComplete={up ? 'new-password' : 'current-password'}
                      placeholder={up ? 'Choose a password' : 'Your password'}
                      value={values.password}
                      onChange={onChange('password')}
                      aria-invalid={invalid('password')}
                      aria-describedby={invalid('password') ? 'auth-error' : undefined}
                      onFocus={onPasswordFocus}
                      onBlur={onBlur}
                    />
                    <button type="button" className="auth-eye" aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} onClick={() => setShow((v) => !v)}>
                      {show ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                    </button>
                  </div>
                  {!up && <Link to="/forgot-password" className="auth-forgot">Forgot it?</Link>}
                </div>
              </>
            )}

            {/* The name + handle beat */}
            {up && step === 1 && (
              <>
                <label className="ui-field">
                  Name
                  <input
                    ref={(el) => { fieldRefs.current.name = el }}
                    className="ui-input"
                    name="name"
                    type="text"
                    autoComplete="name"
                    maxLength={48}
                    placeholder="What friends call you"
                    value={values.name}
                    onChange={onChange('name')}
                    aria-invalid={invalid('name')}
                    aria-describedby={invalid('name') ? 'auth-error' : undefined}
                    onFocus={onFieldFocus}
                    onBlur={onBlur}
                    autoFocus
                  />
                </label>

                <div className="ui-field">
                  <label htmlFor="auth-handle">Handle</label>
                  <div className="auth-handle">
                    <span className="auth-handle__at" aria-hidden="true">@</span>
                    <input
                      id="auth-handle"
                      className="ui-input"
                      name="username"
                      type="text"
                      autoComplete="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      maxLength={24}
                      placeholder="yourhandle"
                      value={values.username}
                      onChange={onChange('username')}
                      onFocus={onFieldFocus}
                      onBlur={onBlur}
                    />
                  </div>
                  <div className="auth-hint" data-state={handleStatus} role="status">
                    {handleStatus === 'available' ? `@${values.username} is yours.` : HANDLE_HINT[handleStatus] ?? ''}
                  </div>
                </div>
              </>
            )}

            {/* The character beat */}
            {up && step === 2 && (
              <div className="auth-char">
                <span className="auth-char__stage" style={{ background: backgroundCss(look.bg) || undefined }}>
                  <ClayCharacter species={species} dress={dress} size={[180, 190]} fill={0.64} mood="happy" react={reaction} idleWaves />
                </span>
                <div className="auth-char__species" role="radiogroup" aria-label="Character">
                  {SPECIES_OPTIONS.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      role="radio"
                      aria-checked={look.species === o.id}
                      aria-label={o.label}
                      className={look.species === o.id ? 'auth-char__tile is-on ui-press' : 'auth-char__tile ui-press'}
                      onClick={() => changeLook({ species: o.id })}
                    >
                      <img src={lookDataUrl({ ...look, species: o.id })} width={48} height={48} alt="" draggable={false} />
                    </button>
                  ))}
                </div>
                <SegmentedTabs aria-label="Dress up" surface="well" className="auth-char__parts" value={part} onChange={setPart} options={PART_TABS} />
                <div className="auth-char__items" role="radiogroup" aria-label={PARTS.find((p) => p.value === part)?.label}>
                  {partOptions.map((o: Option<string>) => (
                    <button
                      key={o.id}
                      type="button"
                      role="radio"
                      aria-checked={look[part] === o.id}
                      aria-label={o.label}
                      title={o.label}
                      className={look[part] === o.id ? 'auth-char__tile auth-char__tile--sm is-on ui-press' : 'auth-char__tile auth-char__tile--sm ui-press'}
                      onClick={() => changeLook({ [part]: o.id })}
                    >
                      {o.id === 'none' ? <span className="auth-char__none">None</span> : <img src={lookDataUrl({ ...look, [part]: o.id } as Look, 96)} width={40} height={40} alt="" draggable={false} />}
                    </button>
                  ))}
                </div>
                <div className="auth-char__actions">
                  <button type="button" className="auth-char__surprise" onClick={() => changeLook(randomLook(NEW_USER))}>
                    Surprise me
                  </button>
                  <button type="button" className="auth-char__surprise" disabled={isBare(look)} onClick={() => changeLook(bare(look.species))}>
                    Clear
                  </button>
                </div>
              </div>
            )}

            {/* The claim beat */}
            {up && step === 3 && (
              <div className="auth-claim">
                <span className="auth-char__stage" style={{ background: backgroundCss(look.bg) || undefined }}>
                  <ClayCharacter species={species} dress={dress} size={[180, 190]} fill={0.64} mood="happy" react={reaction} idleWaves />
                </span>
                <p className="auth-claim__line">You're <b>@{session?.user.username}</b>. Your corner of the map is ready.</p>
              </div>
            )}

            {serverError && (
              <div id="auth-error" role="alert" className="auth-error">
                {serverError.message}
              </div>
            )}

            {up && step > 0 && step < 2 ? (
              <div className="auth-nav">
                <ClayButton type="button" variant="ghost" onClick={() => { setServerError(null); setStep(step - 1) }}>Back</ClayButton>
                <ClayButton type="submit" disabled={pending || !canContinue} aria-busy={pending}>
                  {pending ? busyLabel : cta}
                </ClayButton>
              </div>
            ) : (
              <ClayButton type="submit" disabled={pending || !canContinue} aria-busy={pending}>
                {pending ? busyLabel : cta}
              </ClayButton>
            )}

            {showAside && (
              <>
                <div className="auth-or">or</div>
                <div className="auth-social">
                  {GOOGLE_CLIENT_ID && <GoogleSignIn onCredential={onGoogle} disabled={pending} />}
                </div>
              </>
            )}

            {up && step === 0 && (
              <p className="auth-terms">
                By signing up you agree to the <a href="#terms">Terms</a> and <a href="#privacy">Privacy</a>.
              </p>
            )}
          </PaperChip>

          {(!up || step === 0) && (
            <p className="auth-swap">
              {up ? 'Already have an account? ' : 'New to TOONES? '}
              <button type="button" onClick={() => changeMode(up ? 'in' : 'up')}>{up ? 'Sign in' : 'Create an account'}</button>
            </p>
          )}
        </div>
      </main>

      <NightToggle className="auth-night" />
    </div>
  )
}
