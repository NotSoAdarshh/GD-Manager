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
    <button type="button" className={compact ? 'inline-flex size-8 items-center justify-center rounded-[6px] border border-solid border-control-border bg-transparent p-0 text-ink hover:bg-hover narrow:size-11' : undefined}
      aria-label={`Cancel case ${entry.number}`} title="Cancel case" onClick={() => {
        confirmedCase.current = entry
        setError('')
        dialog.current.querySelector('form').reset()
        dialog.current.showModal()
      }}>
      {compact ? <Ban size={16} aria-hidden="true" /> : 'Cancel case'}
    </button>
    <dialog ref={dialog} className="fixed inset-0 m-auto h-fit w-[calc(100%-32px)] max-w-[400px] rounded-[10px] border-0 bg-surface p-6 text-ink backdrop:bg-black/60 [&_p]:my-4" aria-label={`Confirm cancellation of ${entry.number}`}>
      <form onSubmit={submit}>
        <h2>Cancel case {entry.number}?</h2>
        <p>The case stays in the register’s All cases view with its history.</p>
        <label className="grid min-w-0 gap-1 font-semibold [&_:is(select,input,textarea)]:w-full [&_:is(select,input,textarea)]:min-w-0 [&_:is(select,input,textarea)]:font-normal my-4">Cancellation reason
          <textarea name="reason" required rows={3} />
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="flex flex-wrap items-center gap-3 mb-0 justify-end">
          <button type="button" onClick={() => dialog.current.close()}>Keep case</button>
          <button type="submit" className="inline-flex min-h-10 w-fit items-center rounded-[6px] border border-solid px-3 py-2 font-semibold no-underline narrow:min-h-11 border-transparent bg-action text-rail hover:bg-ink" disabled={saving}>Confirm cancellation</button>
        </div>
      </form>
    </dialog>
  </>
}
