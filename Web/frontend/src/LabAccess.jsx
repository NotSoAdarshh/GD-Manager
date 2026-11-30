import { useEffect, useState } from 'react'
import App from './App'
import Auth from './Auth'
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
      setAccess((previous) => previous && previous.user_id !== session.user.id ? null : previous)
      // Auth callbacks run inside the SDK's session lock.
      task = setTimeout(async () => {
        try {
          const profile = await staffProfile(session.user.id)
          if (request !== revision) return
          if (!profile) {
            setAccess(null)
            setError('No staff profile found for this account. Contact the lab owner.')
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

  if (client && access === undefined) return <main className="workspace" role="status">Checking your session…</main>
  if (!access) return <Auth page="login" accessError={error} />
  return <App key={`${access.user_id}:${access.dataset}`} profile={access} />
}
