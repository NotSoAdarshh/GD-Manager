import { useEffect, useRef, useState } from 'react'
import { client } from '../supabase'
import { usePageMotion } from '../usePageMotion'
import SignOutDialog from './SignOutDialog'

export default function StaffAccessRequest() {
  const [status, setStatus] = useState(undefined)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const signOutDialog = useRef(null)
  const contentRef = usePageMotion(status)

  useEffect(() => {
    let current = true
    client.rpc('request_staff_access').then(({ data, error }) => {
      if (!current) return
      if (error) setError(error.message)
      else setStatus(data)
    })
    return () => { current = false }
  }, [])

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const name = new FormData(event.currentTarget).get('name').trim()
    setBusy(true)
    setError('')
    const { data, error } = await client.rpc('request_staff_access', { p_display_name: name })
    if (error) setError(error.message)
    else setStatus(data)
    setBusy(false)
  }

  async function signOut() {
    const { error } = await client.auth.signOut({ scope: 'local' })
    if (error) setError('Could not sign out. Check your connection and try again.')
    else window.location.replace('/login')
  }

  return (
    <main className="grid min-h-dvh place-items-center px-5 py-10">
      <section ref={contentRef} className="grid w-full max-w-[400px] gap-4" aria-labelledby="staff-access-title">
        <h1 id="staff-access-title" className="page-title text-[28px]/[34px] font-semibold">Staff access</h1>
        <p role="status" className="text-muted">
          {status === 'pending' ? 'Your request is awaiting review by a lab owner.'
            : status === 'rejected' ? 'Your request was declined. Contact the lab owner if you have questions.'
              : status === 'approved' ? 'Your request was approved.'
                : status === null ? 'Ask a lab owner to approve your staff access.'
                  : error ? '' : 'Checking your request…'}
        </p>
        {status === null && <form className="grid gap-4" onSubmit={submit}>
          <label className="grid min-w-0 gap-1 font-semibold [&_:is(select,input,textarea)]:w-full [&_:is(select,input,textarea)]:min-w-0 [&_:is(select,input,textarea)]:font-normal">Full name<input name="name" autoComplete="name" maxLength={100} required /></label>
          <button className="inline-flex min-h-10 w-fit items-center rounded-[6px] border border-solid px-3 py-2 font-semibold no-underline narrow:min-h-11 border-transparent bg-action text-rail hover:bg-ink" disabled={busy}>{busy ? 'Sending…' : 'Request staff access'}</button>
        </form>}
        {error && <p role="alert" className="rounded-lg bg-amber-surface p-3 text-amber-ink">{error}</p>}
        <div className="flex flex-wrap gap-4">
          {(status === 'pending' || status === 'approved' || error) &&
            <button type="button" className="min-h-11 underline" onClick={() => window.location.reload()}>
              {status === 'approved' ? 'Open lab' : 'Check status'}
            </button>}
          <button type="button" className="min-h-11 underline" aria-haspopup="dialog"
            onClick={() => signOutDialog.current.showModal()}>Sign out</button>
        </div>
        <SignOutDialog dialogRef={signOutDialog} onSignOut={signOut} />
      </section>
    </main>
  )
}
