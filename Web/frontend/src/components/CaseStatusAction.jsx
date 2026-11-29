import { useRef } from 'react'
import { getPrimaryCaseStep } from '../caseStatus'

export default function CaseStatusAction({ entry, onStatusChange, statusRef }) {
  const dialog = useRef(null)
  const holdDialog = useRef(null)
  const step = getPrimaryCaseStep(entry)
  if (!step) return null

  function changeStatus(reason) {
    statusRef.current.focus()
    onStatusChange(entry.number, entry.status, reason)
  }

  function confirmDelivery(event) {
    event.preventDefault()
    dialog.current.close()
    changeStatus()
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
    changeStatus(reason)
  }

  return (
    <>
      <button type="button" className="primary-action"
        onClick={step.status === 'Delivered' ? () => dialog.current.showModal() : () => changeStatus()}>
        {step.label}
      </button>
      {entry.status !== 'On hold' && (
        <>
          <button type="button" onClick={() => holdDialog.current.showModal()}>Place on hold</button>
          <dialog ref={holdDialog} className="case-status-dialog" aria-labelledby="hold-title"
            onClose={(event) => event.currentTarget.querySelector('form').reset()}>
            <form onSubmit={confirmHold}>
              <h2 id="hold-title">Place on hold</h2>
              <label className="field my-4">Hold reason
                <textarea name="reason" rows="3" required autoFocus
                  onInput={(event) => event.currentTarget.setCustomValidity('')} />
              </label>
              <div className="case-dialog-actions">
                <button type="button" onClick={() => holdDialog.current.close()}>Cancel</button>
                <button type="submit" className="primary-action">Place on hold</button>
              </div>
            </form>
          </dialog>
        </>
      )}
      {step.status === 'Delivered' && (
        <dialog ref={dialog} className="case-status-dialog" aria-labelledby="delivery-title" aria-describedby="delivery-description">
          <form onSubmit={confirmDelivery}>
            <h2 id="delivery-title">Mark delivered?</h2>
            <p id="delivery-description">Confirm that case <strong>{entry.number}</strong> has been handed over to <strong>{entry.doctor}</strong>.</p>
            <div className="case-dialog-actions">
              <button type="button" autoFocus onClick={() => dialog.current.close()}>Keep ready</button>
              <button type="submit" className="primary-action">Mark delivered</button>
            </div>
          </form>
        </dialog>
      )}
    </>
  )
}
