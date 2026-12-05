import { useEffect, useState } from 'react'
import App from './App'
import Auth from './Auth'
import StaffAccessRequest from './components/StaffAccessRequest'
import { clearCaseReminders } from './caseReminders'
import { client, staffProfile } from './supabase'

export default function LabAccess() {
  const [access, setAccess] = useState(undefined)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!client) return
    let revision = 0
    let task

    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      const request = ++revision
      clearTimeout(task)
      if (!session) {
        setAccess(null)
        setError('')
        return
      }
      setAccess((previous) => previous && (previous.user_id ?? previous.applicantId) !== session.user.id ? null : previous)
      // Auth callbacks run inside the SDK's session lock.
      task = setTimeout(async () => {
        try {
          const profile = await staffProfile(session.user.id)
          if (request !== revision) return
          if (!profile) {
            setError('')
            setAccess({ applicantId: session.user.id })
            return
          }
          if (!profile.active) {
            setAccess(null)
            setError('Your lab account is deactivated. Contact the lab owner.')
            return
          }
          setError('')
          setAccess(profile)
        } catch (err) {
          if (request !== revision) return
          setAccess(null)
          setError(err.message || 'Lab access could not be verified. Sign in again to retry.')
        }
      })
    })
    return () => {
      revision += 1
      clearTimeout(task)
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (access === null || access?.applicantId) void clearCaseReminders()
  }, [access])

  if (client && access === undefined) return <main className="min-w-0 px-8 pt-[calc(24px+var(--safe-top))] pb-8 tablet:px-6 narrow:flex-1 narrow:pt-[calc(16px+var(--safe-top))] narrow:pb-[calc(120px+var(--safe-bottom))] narrow:pl-[max(16px,var(--safe-left))] narrow:pr-[max(16px,var(--safe-right))] compact-narrow:pb-6" role="status">Checking your session…</main>
  if (!access) return <Auth page="login" accessError={error} />
  if (access.applicantId) return <StaffAccessRequest key={access.applicantId} />
  return <App key={`${access.user_id}:${access.dataset}`} profile={access} />
}
