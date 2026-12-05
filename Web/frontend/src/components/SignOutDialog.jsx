import { useId, useRef, useState } from 'react'

export default function SignOutDialog({ dialogRef, onSignOut }) {
  const titleId = useId()
  const descriptionId = useId()
  const submitting = useRef(false)
  const [busy, setBusy] = useState(false)

  async function confirmSignOut(event) {
    event.preventDefault()
    if (submitting.current) return
    submitting.current = true
    setBusy(true)
    try {
      await onSignOut()
    } finally {
      dialogRef.current?.close()
      submitting.current = false
      setBusy(false)
    }
  }

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId} aria-describedby={descriptionId}
      className="fixed inset-0 m-auto h-fit w-[calc(100%-32px)] max-w-[400px] rounded-[10px] bg-surface p-6 text-ink backdrop:bg-black/60"
      onCancel={(event) => { if (submitting.current) event.preventDefault() }}>
      <form onSubmit={confirmSignOut}>
        <h2 id={titleId}>Sign out?</h2>
        <p id={descriptionId} className="mt-2 text-muted">You’ll need to sign in again to access the lab.</p>
        <div className="mt-5 flex flex-wrap justify-end gap-3">
          <button type="button" autoFocus disabled={busy} onClick={() => dialogRef.current.close()}>Cancel</button>
          <button className="bg-action text-rail hover:bg-ink disabled:opacity-50" disabled={busy}>
            {busy ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
