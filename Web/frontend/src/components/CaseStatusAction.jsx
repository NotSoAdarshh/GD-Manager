import { useRef, useState } from 'react'
import { getPrimaryCaseStep } from '../caseStatus'

export default function CaseStatusAction({ entry, onStatusChange, statusRef, busy }) {
  const dialog = useRef(null)
  const holdDialog = useRef(null)
  const confirmedCase = useRef(null)
  const [error, setError] = useState('')
  const step = getPrimaryCaseStep(entry)
  if (!step) return null

  async function changeStatus(target, reason) {
    statusRef.current.focus()
    setError('')
    try {
      await onStatusChange(target, reason)
    } catch (failure) {
      setError(failure.message)
    }
  }

  function confirm(dialogRef) {
    confirmedCase.current = entry
    dialogRef.current.showModal()
  }

  function confirmDelivery(event) {
    event.preventDefault()
    dialog.current.close()
    changeStatus(confirmedCase.current)
  }

  function confirmHold(event) {
    event.preventDefault()
    const reasonField = event.currentTarget.elements.namedItem('reason')
    const reason = reasonField.value.trim()
    if (!reason) {
      reasonField.setCustomValidity('Enter a reason for putting this case on hold.')
      reasonField.reportValidity()
      return
    }
    holdDialog.current.close()
    changeStatus(confirmedCase.current, reason)
  }

  return (
    <>
      <button type="button" className="inline-flex min-h-10 w-fit items-center rounded-[6px] border border-solid px-3 py-2 font-semibold no-underline narrow:min-h-11 border-transparent bg-action text-rail hover:bg-ink" disabled={busy}
        onClick={step.status === 'Delivered' ? () => confirm(dialog) : () => changeStatus(entry)}>
        {step.label}
      </button>
      {entry.status !== 'On hold' && (
        <>
          <button type="button" disabled={busy} onClick={() => confirm(holdDialog)}>Place on hold</button>
          <dialog ref={holdDialog} className="fixed inset-0 m-auto h-fit w-[calc(100%-32px)] max-w-[400px] rounded-[10px] border-0 bg-surface p-6 text-ink backdrop:bg-black/60 [&_p]:my-4" aria-labelledby="hold-title"
            onClose={(event) => event.currentTarget.querySelector('form').reset()}>
            <form onSubmit={confirmHold}>
              <h2 id="hold-title">Place on hold</h2>
              <label className="grid min-w-0 gap-1 font-semibold [&_:is(select,input,textarea)]:w-full [&_:is(select,input,textarea)]:min-w-0 [&_:is(select,input,textarea)]:font-normal my-4">Hold reason
                <textarea name="reason" rows="3" required autoFocus
                  onInput={(event) => event.currentTarget.setCustomValidity('')} />
              </label>
              <div className="flex flex-wrap items-center gap-3 mb-0 justify-end">
                <button type="button" onClick={() => holdDialog.current.close()}>Cancel</button>
                <button type="submit" className="inline-flex min-h-10 w-fit items-center rounded-[6px] border border-solid px-3 py-2 font-semibold no-underline narrow:min-h-11 border-transparent bg-action text-rail hover:bg-ink">Place on hold</button>
              </div>
            </form>
          </dialog>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {step.status === 'Delivered' && (
        <dialog ref={dialog} className="fixed inset-0 m-auto h-fit w-[calc(100%-32px)] max-w-[400px] rounded-[10px] border-0 bg-surface p-6 text-ink backdrop:bg-black/60 [&_p]:my-4" aria-labelledby="delivery-title" aria-describedby="delivery-description">
          <form onSubmit={confirmDelivery}>
            <h2 id="delivery-title">Mark delivered?</h2>
            <p id="delivery-description">Confirm that case <strong>{entry.number}</strong> has been handed over to <strong>{entry.doctor}</strong>.</p>
            <div className="flex flex-wrap items-center gap-3 mb-0 justify-end">
              <button type="button" autoFocus onClick={() => dialog.current.close()}>Keep ready</button>
              <button type="submit" className="inline-flex min-h-10 w-fit items-center rounded-[6px] border border-solid px-3 py-2 font-semibold no-underline narrow:min-h-11 border-transparent bg-action text-rail hover:bg-ink">Mark delivered</button>
            </div>
          </form>
        </dialog>
      )}
    </>
  )
}
