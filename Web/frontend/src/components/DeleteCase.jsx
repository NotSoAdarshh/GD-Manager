import { Trash2 } from 'lucide-react'
import { useId, useRef } from 'react'

export default function DeleteCase({ entry, onDelete, compact = false }) {
  const dialog = useRef(null)
  const titleId = useId()
  const descriptionId = useId()
  return (
    <>
      <button type="button" className={compact ? 'case-row-action' : undefined}
        aria-label={compact ? `Delete case ${entry.number}` : undefined}
        title={compact ? 'Delete case' : undefined}
        onClick={() => dialog.current.showModal()}>
        {compact ? <Trash2 size={16} aria-hidden="true" /> : 'Delete case'}
      </button>
      <dialog ref={dialog} className="case-status-dialog" aria-labelledby={titleId} aria-describedby={descriptionId}>
        <form onSubmit={(event) => { event.preventDefault(); dialog.current.close(); onDelete(entry.number) }}>
          <h2 id={titleId}>Delete this case?</h2>
          <p id={descriptionId}>
            Case <strong>{entry.number}</strong> for <strong>{entry.patientName}</strong> will be removed from the register and doctor profile.
          </p>
          <div className="case-dialog-actions">
            <button type="button" autoFocus onClick={() => dialog.current.close()}>Keep case</button>
            <button type="submit" className="primary-action">Delete case</button>
          </div>
        </form>
      </dialog>
    </>
  )
}
