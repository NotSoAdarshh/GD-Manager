import { useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { ArrowLeft, Eye, EyeOff } from 'lucide-react'
import { client, publishableKey, staffProfile, supabaseUrl } from './supabase'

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
  const [mfa, setMfa] = useState(null)
  const invite = page === 'invite'
  const login = page === 'login' && !requestReset
  const reset = requestReset || (page === 'recovery' && !hash && !temporary)
  const canSubmit = login || reset || hash || temporary
  const title = mfa ? 'Verify your sign-in' : login ? 'Sign in' : temporary ? 'Set your password'
    : reset ? 'Reset your password' : invite ? 'Accept your invitation' : 'Continue password recovery'

  async function submit(event) {
    event.preventDefault()
    if (busy || !client) return
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      if (mfa) {
        const { error } = await mfa.client.auth.mfa.challengeAndVerify({
          factorId: mfa.factor, code: fields.get('code'),
        })
        if (error) throw new Error('That code could not be verified. Try a fresh code from your authenticator.')
        setMfa(null)
        if (login) openWorkspace()
      } else if (login) {
        const { data, error } = await client.auth.signInWithPassword({
          email: fields.get('email').trim(), password: fields.get('password'),
        })
        if (error) throw new Error('Sign-in failed. Check your email and password and try again.')
        const profile = await staffProfile(data.user.id)
        if (!profile?.active) {
          await client.auth.signOut({ scope: 'local' })
          throw new Error('Your lab access could not be confirmed. Contact the lab owner.')
        }
        if (profile.role === 'owner') await requireAuthenticator(client, true)
        else openWorkspace()
      } else if (reset) {
        await client.auth.resetPasswordForEmail(fields.get('email').trim(), {
          redirectTo: new URL('/auth/recovery', window.location.origin).href,
        })
        setDone('If an account exists for that email, you’ll receive a password reset link.')
      } else if (!temporary) {
        const isolated = createClient(supabaseUrl, publishableKey, {
          auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'gd-password-link' },
        })
        window.history.replaceState(null, '', window.location.pathname + window.location.search)
        const { error } = await isolated.auth.verifyOtp({ token_hash: hash, type: invite ? 'invite' : 'recovery' })
        setHash(null)
        if (error) throw new Error(invite ? 'This invitation is expired or already used. Ask the lab owner for a new link.'
          : 'This reset link is expired or already used. Request a new one.')
        if (!invite) await requireAuthenticator(isolated, false)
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

  async function requireAuthenticator(authClient, enroll) {
    const { data, error } = await authClient.auth.mfa.listFactors()
    if (error) throw new Error('Authenticator details could not be loaded. Reload the page and try again.')
    const factor = data.totp[0]
    if (factor) {
      setMfa({ client: authClient, factor: factor.id })
    } else if (enroll) {
      for (const pending of data.all.filter((item) => item.factor_type === 'totp' && item.status === 'unverified')) {
        const { error } = await authClient.auth.mfa.unenroll({ factorId: pending.id })
        if (error) throw new Error('Authenticator setup could not be restarted. Try signing in again.')
      }
      const { data: enrollment, error } = await authClient.auth.mfa.enroll({ factorType: 'totp' })
      if (error) throw new Error('Authenticator setup failed. Try signing in again.')
      setMfa({ client: authClient, factor: enrollment.id, secret: enrollment.totp.secret })
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center px-5 py-10">
      <section aria-labelledby="auth-title" className="w-full max-w-[400px]">
        <p className="mb-5 border-b border-divider pb-4 text-base font-semibold">GD Dental Lab</p>
        <h1 id="auth-title" className="text-[28px]/[34px] font-semibold">{done ? 'Account access' : title}</h1>
        <p className="mt-2 mb-6 text-muted">
          {done || (mfa ? 'Enter the six-digit code from your authenticator.' : login ? 'Use your lab staff account.'
            : reset ? 'Enter your account email to request a secure link.' : temporary ? 'Choose a password for your lab account.'
              : invite && !hash ? 'Ask the lab owner for an invitation, then open the link in your email.'
                : 'Continue to verify the link and choose your password.')}
        </p>
        {done ? (
          <a href="/login" className="underline">Sign in</a>
        ) : canSubmit && (
          <form onSubmit={submit} className="grid gap-4">
            {mfa ? (
              <>
                {mfa.secret && <p className="m-0 break-all text-muted">Add this setup key to your authenticator app <strong className="block select-all text-ink">{mfa.secret}</strong></p>}
                <label className="grid gap-2">Authenticator code
                  <input className={fieldClass} name="code" inputMode="numeric" autoComplete="one-time-code"
                    required pattern="[0-9]{6}" maxLength={6} />
                </label>
              </>
            ) : (
              <>
                {(login || reset) && <label className="grid gap-2">Email
                  <input className={fieldClass} name="email" type="email" autoComplete="username" required />
                </label>}
                {(login || temporary) && (
                  <>
                    <div className="grid gap-2">
                      <label htmlFor="auth-password">Password</label>
                      <div className="relative">
                        <input className={fieldClass + ' pr-12'} id="auth-password" name="password"
                          type={visible ? 'text' : 'password'} autoComplete={login ? 'current-password' : 'new-password'}
                          minLength={temporary ? 8 : undefined} required />
                        <button type="button" aria-label={visible ? 'Hide password' : 'Show password'}
                          onClick={() => setVisible(!visible)} className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted">
                          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                    </div>
                    {temporary && <label className="grid gap-2">Confirm password
                      <input className={fieldClass} name="confirm" type="password" autoComplete="new-password" required />
                    </label>}
                  </>
                )}
              </>
            )}
            <button className="min-h-11 rounded-lg bg-action px-4 font-semibold text-rail disabled:opacity-50"
              disabled={busy || !client}>
              {busy ? 'Please wait…' : mfa ? 'Verify code' : reset ? 'Send reset link' : title}
            </button>
          </form>
        )}
        {(error || accessError || (!client && canSubmit)) && <p role="alert" className="mt-4 rounded-lg bg-amber-surface p-3 text-amber-ink">
          {error || accessError || 'Authentication is unavailable. Contact the lab administrator.'}
        </p>}
        {!done && <nav aria-label="Account options" className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 text-muted">
          {login && !mfa ? <>
            <button type="button" onClick={() => { setRequestReset(true); setError('') }} className="min-h-11 underline">Forgot password?</button>
            <a href="/signup" className="underline">Invited to join?</a>
          </> : <a href="/login" className="inline-flex min-h-11 items-center gap-2 underline"><ArrowLeft size={15} /> Back to sign in</a>}
        </nav>}
      </section>
    </main>
  )
}

const fieldClass = 'min-h-11 w-full rounded-lg border border-control-border bg-surface px-3 text-ink'
