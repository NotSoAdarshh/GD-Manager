import { useRef, useState } from 'react'
import { Ban } from 'lucide-react'

export default function CancelCase({ entry, onCancelCase, compact }) {
  const dialog = useRef(null)
  const confirmedCase = useRef(null)
  const submitted = useRef(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  if (entry.status === 'Delivered' || entry.status === 'Cancelled') return null

  async function submit(event) {
    event.preventDefault()
    const reason = new FormData(event.currentTarget).get('reason').trim()
    if (submitted.current) return
    if (!reason) {
      setError('Enter a cancellation reason.')
      return
    }
    submitted.current = true
    setSaving(true)
    setError('')
    try {
      await onCancelCase(confirmedCase.current, reason)
      dialog.current?.close()
    } catch (failure) {
      setError(failure.message)
    } finally {
      submitted.current = false
      setSaving(false)
    }
  }

  return <>
    <button type="button" className={compact ? 'case-row-action' : undefined}
      aria-label={`Cancel case ${entry.number}`} title="Cancel case" onClick={() => {
        confirmedCase.current = entry
        setError('')
        dialog.current.querySelector('form').reset()
        dialog.current.showModal()
      }}>
      {compact ? <Ban size={16} aria-hidden="true" /> : 'Cancel case'}
    </button>
    <dialog ref={dialog} className="case-status-dialog" aria-label={`Confirm cancellation of ${entry.number}`}>
      <form onSubmit={submit}>
        <h2>Cancel case {entry.number}?</h2>
        <p>The case stays in the register’s All cases view with its history.</p>
        <label className="field my-4">Cancellation reason
          <textarea name="reason" required rows={3} />
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="case-dialog-actions">
          <button type="button" onClick={() => dialog.current.close()}>Keep case</button>
          <button type="submit" className="primary-action" disabled={saving}>Confirm cancellation</button>
        </div>
      </form>
    </dialog>
  </>
}
