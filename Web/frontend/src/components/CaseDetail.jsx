import { useRef, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import CancelCase from './CancelCase'
import CaseHistory from './CaseHistory'
import CaseStatusAction from './CaseStatusAction'
import { Badge, DueDate } from './CaseDisplay'
import ToothChart from './ToothChart'

export default function CaseDetail({ entry, detailTitle, backHref, editHref, onCancelCase, onStatusChange,
  onTransition, onNote, related, timezone, owner, busy }) {
  const status = useRef(null)
  const history = useRef(null)
  const [error, setError] = useState('')
  const closed = ['Delivered', 'Cancelled'].includes(entry.status)
  const linkedRemake = related.some((candidate) => candidate.originalId === entry.id)
  const reasonAction = entry.status === 'Ready' ? 'return_to_production' : closed && owner && !linkedRemake ? 'reopen' : null

  async function submitText(event, save) {
    event.preventDefault()
    const form = event.currentTarget
    const value = new FormData(form).get('text').trim()
    if (!value) return
    setError('')
    try {
      await save(value)
      form.reset()
    } catch (failure) {
      setError(failure.message)
    }
  }
  return (
    <section className="max-w-[760px]">
      <a className="mb-3 inline-flex min-h-11 items-center gap-2" href={backHref}>
        {backHref === '#register' && <ArrowLeft className="shrink-0" size={16} aria-hidden="true" />}
        {backHref === '#dashboard' ? 'Back to Dashboard' : backHref === '#register' ? 'Back to Register' : 'Back to doctor profile'}
      </a>
      <h1 ref={detailTitle} tabIndex={-1}>{entry.number}</h1>
      <p className="my-3">{entry.doctor}<span className="text-[13px]/[18px] text-muted mt-1 block">{entry.clinic}</span></p>
      <dl className="my-6 flex flex-wrap gap-x-8 gap-y-4 rounded-[10px] bg-surface p-4 [&_dt]:text-muted [&_dd]:mx-0 [&_dd]:mt-1 [&_dd]:mb-0 [&_a]:wrap-anywhere">
        <div><dt>Clinic reference</dt><dd>{entry.clinicReference}</dd></div>
        <div><dt>Due date</dt><dd><DueDate entry={entry} /></dd></div>
        <div><dt>Status</dt><dd tabIndex={-1} ref={status} role="status"><span className="motion-feedback inline-block" key={entry.status}><Badge>{entry.status}</Badge></span></dd></div>
      </dl>
      {entry.status === 'On hold' && entry.holdReason && <p><strong>Hold reason:</strong> {entry.holdReason}</p>}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <CaseStatusAction entry={entry} onStatusChange={onStatusChange} statusRef={status} busy={busy} />
        <button type="button" onClick={() => history.current.focus()}>View history</button>
      </div>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        {entry.status !== 'Delivered' && entry.status !== 'Cancelled' &&
          <a className="inline-flex min-h-10 w-fit items-center rounded-[6px] border border-solid px-3 py-2 font-semibold no-underline narrow:min-h-11 border-control-border bg-surface hover:bg-hover" href={editHref}>Edit case</a>}
        <CancelCase entry={entry} onCancelCase={onCancelCase} />
        {entry.status === 'Delivered' && <a className="inline-flex min-h-10 w-fit items-center rounded-[6px] border border-solid px-3 py-2 font-semibold no-underline narrow:min-h-11 border-control-border bg-surface hover:bg-hover" href={`#new-case?remake=${entry.number}`}>Start remake</a>}
      </div>
      {related.length > 0 && <p>Related cases {related.map((candidate) => (
        <a key={candidate.id} className="whitespace-nowrap tabular-nums font-[650] mr-3" href={`#case/${candidate.number}`}>{candidate.number}</a>
      ))}</p>}
      {error && <p role="alert">{error}</p>}
      {reasonAction && <details className="my-3">
        <summary>{reasonAction === 'reopen' ? 'Reopen case' : 'Return to production'}</summary>
        <form className="grid gap-3 my-3" onSubmit={(event) => submitText(event, (reason) => onTransition(entry, reasonAction, reason))}>
          <label className="grid min-w-0 gap-1 font-semibold [&_:is(select,input,textarea)]:w-full [&_:is(select,input,textarea)]:min-w-0 [&_:is(select,input,textarea)]:font-normal">Reason<textarea name="text" required rows={2} /></label>
          <button type="submit" disabled={busy}>Confirm status change</button>
        </form>
      </details>}
      <h2>Work requested</h2>
      {entry.items && (
        <>
          <ul>{entry.items.map((item) => (
            <li key={item.id}>
              {item.quantity} × {item.type === 'Other' ? item.description : item.type}
              <ToothChart values={item.teeth} />
              {[item.location, item.material, item.shade, item.instructions].filter(Boolean).map((value, index) =>
                <span className="text-[13px]/[18px] text-muted mt-1 block" key={index}>{value}</span>,
              )}
            </li>
          ))}</ul>
          {entry.instructions && <p>{entry.instructions}</p>}
        </>
      )}
      {!closed && <form className="grid gap-3 my-4" onSubmit={(event) => submitText(event, (note) => onNote(entry, note))}>
        <label className="grid min-w-0 gap-1 font-semibold [&_:is(select,input,textarea)]:w-full [&_:is(select,input,textarea)]:min-w-0 [&_:is(select,input,textarea)]:font-normal">Case note<textarea name="text" required rows={2} /></label>
        <button type="submit" disabled={busy}>Add note</button>
      </form>}
      <CaseHistory entry={entry} sectionRef={history} timezone={timezone} />
    </section>
  )
}
