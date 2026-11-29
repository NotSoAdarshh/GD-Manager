import { useRef } from 'react'
import DeleteCase from './DeleteCase'
import CaseHistory from './CaseHistory'
import CaseStatusAction from './CaseStatusAction'
import { Badge, DueDate } from './CaseDisplay'
import ToothChart from './ToothChart'

export default function CaseDetail({ entry, detailTitle, backHref, editHref, onDelete, onStatusChange }) {
  const status = useRef(null)
  const history = useRef(null)
  return (
    <section className="case-detail">
      <a className="back-link" href={backHref}>{backHref === '#dashboard' ? 'Back to Dashboard' : backHref === '#register' ? 'Back to Register' : 'Back to doctor profile'}</a>
      <h1 ref={detailTitle} tabIndex={-1}>{entry.number}</h1>
      <p className="detail-doctor">{entry.doctor}<span className="metadata">{entry.clinic}</span></p>
      <dl className="detail-fields">
        <div><dt>Patient name</dt><dd>{entry.patientName}</dd></div>
        <div><dt>Due date</dt><dd><DueDate entry={entry} /></dd></div>
        <div><dt>Status</dt><dd tabIndex={-1} ref={status} role="status"><Badge>{entry.status}</Badge></dd></div>
      </dl>
      {entry.status === 'On hold' && entry.holdReason && <p><strong>Hold reason:</strong> {entry.holdReason}</p>}
      <div className="case-detail-actions">
        <CaseStatusAction entry={entry} onStatusChange={onStatusChange} statusRef={status} />
        <button type="button" onClick={() => history.current.focus()}>View history</button>
      </div>
      <div className="case-detail-actions">
        {entry.status !== 'Delivered' && entry.status !== 'Cancelled' &&
          <a className="secondary-action" href={editHref}>Edit case</a>}
        <DeleteCase entry={entry} onDelete={onDelete} />
      </div>
      <h2>Work requested</h2>
      {entry.items && (
        <>
          <ul>{entry.items.map((item) => (
            <li key={item.id}>
              {item.quantity} × {item.type === 'Other' ? item.description : item.type}
              <ToothChart values={item.teeth} />
              {[item.location, item.material, item.shade, item.instructions].filter(Boolean).map((value, index) =>
                <span className="metadata" key={index}>{value}</span>,
              )}
            </li>
          ))}</ul>
          {entry.instructions && <p>{entry.instructions}</p>}
        </>
      )}
      <CaseHistory entry={entry} sectionRef={history} />
    </section>
  )
}
