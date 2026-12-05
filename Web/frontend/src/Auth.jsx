import { useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { createClient, isAuthRetryableFetchError } from '@supabase/supabase-js'
import { ArrowLeft, Eye, EyeOff } from 'lucide-react'
import { client, publishableKey, staffProfile, supabaseUrl } from './supabase'
import { usePageMotion } from './usePageMotion'

const androidApp = Capacitor.getPlatform() === 'android'
const hostedWebOrigin = 'https://gd-manager.pages.dev'

function openWorkspace() {
  if (window.location.pathname === '/') window.location.reload()
  else window.location.replace('/')
}

export default function Auth({ page, accessError }) {
  const [hash, setHash] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('token_hash'))
  const [temporary, setTemporary] = useState(null)
  const [requestReset, setRequestReset] = useState(false)
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState('')
  const invite = page === 'invite'
  const signup = page === 'signup'
  const login = page === 'login' && !requestReset
  const reset = requestReset || (page === 'recovery' && !hash && !temporary)
  const canSubmit = login || signup || reset || hash || temporary
  const title = signup ? 'Create an account' : login ? 'Sign in' : temporary ? 'Set your password'
    : reset ? 'Reset your password' : invite ? 'Accept your invitation' : 'Continue password recovery'
  const contentRef = usePageMotion(done || title)

  async function submit(event) {
    event.preventDefault()
    if (busy || !client) return
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      if (login) {
        const { data, error } = await client.auth.signInWithPassword({
          email: fields.get('email').trim(), password: fields.get('password'),
        })
        if (error) throw new Error('Sign-in failed. Check your email and password and try again.')
        const profile = await staffProfile(data.user.id)
        if (profile && !profile.active) {
          await client.auth.signOut({ scope: 'local' })
          throw new Error('Your lab account is deactivated. Contact the lab owner.')
        }
        openWorkspace()
      } else if (signup) {
        const password = fields.get('password')
        if (password !== fields.get('confirm')) throw new Error('The passwords don’t match.')
        const email = fields.get('email').trim()
        const { error } = await client.functions.invoke('create-applicant', { body: { email, password } })
        if (error) throw new Error('Could not create an account. Check your details and try again, or sign in if you already have an account.')
        const { error: signInError } = await client.auth.signInWithPassword({ email, password })
        if (signInError) setDone('Your account is ready. Sign in to request staff access.')
        else openWorkspace()
      } else if (reset) {
        const { error } = await client.auth.resetPasswordForEmail(fields.get('email').trim(), {
          redirectTo: new URL('/auth/recovery', androidApp ? hostedWebOrigin : window.location.origin).href,
        })
        if (isAuthRetryableFetchError(error) && error.status === 0) {
          throw new Error('Could not reach password recovery. Check your connection and try again.')
        }
        // Delivery and email-specific throttling can fail only for existing accounts.
        setDone('If the email is registered and delivery succeeds, you’ll receive a reset link. If it doesn’t arrive, wait a few minutes and try again or contact the lab owner.')
      } else if (!temporary) {
        const isolated = createClient(supabaseUrl, publishableKey, {
          auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'gd-password-link' },
        })
        window.history.replaceState(null, '', window.location.pathname + window.location.search)
        const { data, error } = await isolated.auth.verifyOtp({ token_hash: hash, type: invite ? 'invite' : 'recovery' })
        if (error && error.code !== 'otp_expired' && error.code !== 'validation_failed') {
          throw new Error('Could not verify this link right now. Wait a moment and try again.')
        }
        setHash(null)
        if (error || !data.session) throw new Error(invite ? 'This invitation is expired or already used. Request a password reset if you already accepted it, or ask the lab owner for a new invitation.'
          : 'This reset link is expired or already used. Request a new one.')
        setTemporary(isolated)
      } else {
        const password = fields.get('password')
        if (password !== fields.get('confirm')) throw new Error('The passwords don’t match.')
        const { error } = await temporary.auth.updateUser({ password })
        if (error) throw new Error('Your password could not be saved. Try a different password or request a new link.')
        await temporary.auth.signOut({ scope: 'local' })
        setDone('Your password is set. You can now sign in on the web or return to the Android app.')
      }
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center px-5 py-10">
      <section ref={contentRef} aria-labelledby="auth-title" className={`w-full max-w-[400px]${login || signup
        ? ' relative isolate before:pointer-events-none before:absolute before:-inset-x-3 before:-inset-y-4 before:-z-10 before:rounded-[10px] before:border before:border-divider before:bg-rail sm:before:-inset-6'
        : ''}`}>
        <p className="mb-5 flex items-center gap-2 border-b border-divider pb-4 text-base font-semibold">
          <img src="/gd-logo.png" alt="" width="28" height="28" className="size-7 shrink-0 object-contain" />
          GD Dental Lab
        </p>
        <h1 id="auth-title" className="page-title text-[28px]/[34px] font-semibold">{done ? 'Account access' : title}</h1>
        <p className="mt-2 mb-6 text-muted">
          {done || (signup ? 'Create an account to request staff access.' : login ? 'Use your lab staff account.'
            : reset ? 'Enter your account email to request a secure link.' : temporary ? 'Choose a password for your lab account.'
              : invite && !hash ? 'Ask the lab owner for a fresh invitation, then open the link in your email.'
                : 'Continue to verify the link and choose your password.')}
        </p>
        {done ? (
          <div className="flex flex-wrap gap-4">
            <a href="/login" className="underline">Sign in</a>
            {reset && <button type="button" className="underline" onClick={() => setDone('')}>Request another link</button>}
          </div>
        ) : canSubmit && (
          <form onSubmit={submit} className="grid gap-4">
            {(login || signup || reset) && <label className="grid gap-2">Email
              <input className={fieldClass} name="email" type="email" autoComplete="username" required />
            </label>}
            {(login || signup || temporary) && (
              <>
                <div className="grid gap-2">
                  <label htmlFor="auth-password">Password</label>
                  <div className="relative">
                    <input className={fieldClass + ' pr-12'} id="auth-password" name="password"
                      type={visible ? 'text' : 'password'} autoComplete={login ? 'current-password' : 'new-password'}
                      minLength={signup || temporary ? 8 : undefined} required />
                    <button type="button" aria-label={visible ? 'Hide password' : 'Show password'}
                      onClick={() => setVisible(!visible)} className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted">
                      {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
                {(signup || temporary) && <label className="grid gap-2">Confirm password
                  <input className={fieldClass} name="confirm" type="password" autoComplete="new-password" required />
                </label>}
              </>
            )}
            <button className="min-h-11 rounded-lg bg-action px-4 font-semibold text-rail disabled:opacity-50"
              disabled={busy || !client}>
              {busy ? 'Please wait…' : reset ? 'Send reset link' : title}
            </button>
          </form>
        )}
        {(error || accessError || (!client && canSubmit)) && <p role="alert" className="mt-4 rounded-lg bg-amber-surface p-3 text-amber-ink">
          {error || accessError || 'Authentication is unavailable. Contact the lab administrator.'}
        </p>}
        {!done && <nav aria-label="Account options" className={login
          ? 'mt-6 grid grid-cols-2 gap-3'
          : 'mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 text-muted'}>
          {login ? <>
            <button type="button" onClick={() => { setRequestReset(true); setError('') }}
              className={`${accountActionClass} bg-red-600 hover:bg-red-500`}>Forgot password?</button>
            <a href={androidApp ? `${hostedWebOrigin}/signup` : '/signup'}
              className={`${accountActionClass} bg-surface hover:bg-hover`}>Create an account</a>
          </> : <>
            <a href="/login" className="inline-flex min-h-11 items-center gap-2 underline"><ArrowLeft size={15} /> Back to sign in</a>
            {invite && !hash && !temporary && <a href="/auth/recovery" className="underline">Request a password reset</a>}
          </>}
        </nav>}
      </section>
    </main>
  )
}

const fieldClass = 'min-h-11 w-full rounded-lg border border-control-border bg-surface px-3 text-ink'
const accountActionClass = 'inline-flex min-h-11 items-center justify-center rounded-lg border border-control-border px-2 py-2 text-center font-semibold text-ink'
