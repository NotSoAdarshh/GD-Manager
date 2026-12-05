import { useEffect, useState } from 'react'
import { client } from '../supabase'

export default function Staff({ profile, clock, onMutate }) {
  const [staff, setStaff] = useState([])
  const [requests, setRequests] = useState(null)
  const [requestError, setRequestError] = useState('')
  const [revision, setRevision] = useState(0)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let current = true
    client.from('staff_profiles').select('user_id, display_name, role, active')
      .order('display_name').then(({ data, error }) => {
        if (!current) return
        if (error) setError('Staff could not be loaded.')
        else setStaff(data)
      })
    return () => { current = false }
  }, [revision])

  useEffect(() => {
    if (profile.dataset !== 'live') return
    let current = true
    client.rpc('list_staff_access_requests').then(({ data, error }) => {
      if (!current) return
      setRequestError(error ? 'Staff access requests could not be loaded.' : '')
      if (!error) setRequests(data)
    })
    return () => { current = false }
  }, [profile.dataset, revision])

  async function run(work, message) {
    if (busy) return
    setBusy(true)
    setNotice('')
    setError('')
    try {
      await work()
      setNotice(message)
      setRevision((previous) => previous + 1)
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  function invite(event) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    run(async () => {
      const { error } = await client.functions.invoke('invite-staff', {
        body: {
          email: fields.get('email').trim(), display_name: fields.get('name').trim(),
          role: fields.get('role'), resend: fields.has('resend'),
        },
      })
      if (error) {
        const body = await error.context?.json?.().catch(() => null)
        const fallback = error.context?.status === 404
          ? 'The invitation service could not be found. Check that the invite-staff function is running.'
          : 'Could not send the invitation. Check your connection and try again.'
        throw new Error(body?.error || fallback)
      }
      form.reset()
    }, 'Invitation saved.')
  }

  function saveTimezone(event) {
    event.preventDefault()
    const timezone = new FormData(event.currentTarget).get('timezone').trim()
    run(() => onMutate('set_lab_timezone', { p_timezone: timezone, p_expected_version: clock.version }), 'Timezone saved.')
  }

  function reviewRequest(userId, approve) {
    run(async () => {
      const { error } = await client.rpc('review_staff_access_request', { p_user_id: userId, p_approve: approve })
      if (error) throw error
    }, approve ? 'Staff access approved.' : 'Staff access rejected.')
  }

  return (
    <section className="[&_:is(input,select)]:user-invalid:border-[#ffb4ac]">
      <header className="page-title-row">
        <h1 className="flex min-h-10 items-center narrow:min-h-11">Staff and settings</h1>
      </header>
      {notice && <p role="status" className="motion-feedback">{notice}</p>}
      {error && <p role="alert">{error}</p>}
      <div className="mt-6 grid items-start gap-4 narrow:mt-4 min-[1024px]:grid-cols-2">
        <div className="grid min-w-0 gap-4">
          {profile.dataset === 'live' && <section className="grid gap-4 rounded-[10px] bg-surface p-4" aria-labelledby="staff-requests-title">
            <h2 id="staff-requests-title">Staff access requests</h2>
            {requestError ? <p role="alert">{requestError}</p> : requests === null ? <p role="status">Loading requests…</p>
              : requests.length === 0 ? <p>No pending requests.</p> : (
                <ul className="grid gap-3">
                  {requests.map((request) => (
                    <li key={request.user_id} className="flex flex-wrap items-center justify-between gap-3">
                      <span className="min-w-0 break-words">{request.display_name}<span className="text-[13px]/[18px] text-muted mt-1 block">{request.email}</span></span>
                      <div className="flex flex-wrap gap-2">
                        <button type="button" disabled={busy} aria-label={`Approve ${request.display_name}`}
                          onClick={() => reviewRequest(request.user_id, true)}>Approve</button>
                        <button type="button" disabled={busy} aria-label={`Reject ${request.display_name}`}
                          onClick={() => reviewRequest(request.user_id, false)}>Reject</button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
          </section>}
          <div className="grid gap-4 rounded-[10px] bg-surface p-4">
            <h2>Staff access</h2>
            <ul className="grid gap-3">
              {staff.map((member) => (
                <li key={member.user_id} className="flex flex-wrap items-center justify-between gap-3">
                  <span>{member.display_name}<span className="text-[13px]/[18px] text-muted mt-1 block">{member.role} · {member.active ? 'Active' : 'Inactive'}</span></span>
                  {member.user_id !== profile.user_id && (
                    <button type="button" disabled={busy} onClick={() => run(() => onMutate('set_staff_active', {
                      p_user_id: member.user_id, p_active: !member.active,
                    }), 'Staff access updated.')}>{member.active ? 'Deactivate' : 'Reactivate'}</button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="grid min-w-0 gap-4">
          <form className="grid gap-4 rounded-[10px] bg-surface p-4" onSubmit={invite}>
            <h2>Invite staff</h2>
            <label className="grid min-w-0 gap-1 font-semibold [&_:is(select,input,textarea)]:w-full [&_:is(select,input,textarea)]:min-w-0 [&_:is(select,input,textarea)]:font-normal">Display name<input name="name" required /></label>
            <label className="grid min-w-0 gap-1 font-semibold [&_:is(select,input,textarea)]:w-full [&_:is(select,input,textarea)]:min-w-0 [&_:is(select,input,textarea)]:font-normal">Email<input name="email" type="email" required /></label>
            <label className="grid min-w-0 gap-1 font-semibold [&_:is(select,input,textarea)]:w-full [&_:is(select,input,textarea)]:min-w-0 [&_:is(select,input,textarea)]:font-normal">Role<select name="role"><option value="staff">Staff</option><option value="owner">Owner</option></select></label>
            <label className="flex min-h-11 items-center gap-2"><input name="resend" type="checkbox" className="size-4 min-h-0 w-4 shrink-0" /> Resend an existing invitation</label>
            <button type="submit" className="inline-flex min-h-10 w-fit items-center rounded-[6px] border border-solid px-3 py-2 font-semibold no-underline narrow:min-h-11 border-transparent bg-action text-rail hover:bg-ink" disabled={busy}>Send invitation</button>
          </form>
          <form key={clock.version} className="grid gap-4 rounded-[10px] bg-surface p-4" onSubmit={saveTimezone}>
            <h2>Lab settings</h2>
            <label className="grid min-w-0 gap-1 font-semibold [&_:is(select,input,textarea)]:w-full [&_:is(select,input,textarea)]:min-w-0 [&_:is(select,input,textarea)]:font-normal">Timezone<input name="timezone" defaultValue={clock.timezone} required /></label>
            <button type="submit" disabled={busy}>Save timezone</button>
          </form>
        </div>
      </div>
    </section>
  )
}
