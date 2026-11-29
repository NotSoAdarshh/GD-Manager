import { useRef } from 'react'
import { nextCaseSteps } from '../caseStatus'

export default function CaseStatusAction({ entry, onAdvance, statusRef }) {
  const dialog = useRef(null)
  const step = nextCaseSteps[entry.status]
  if (!step) return null

  function advance() {
    statusRef.current.focus()
    onAdvance(entry.number, entry.status)
  }

  function confirmDelivery(event) {
    event.preventDefault()
    dialog.current.close()
    advance()
  }

  return (
    <>
      <button type="button" className="primary-action"
        onClick={step.status === 'Delivered' ? () => dialog.current.showModal() : advance}>
        {step.label}
      </button>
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
