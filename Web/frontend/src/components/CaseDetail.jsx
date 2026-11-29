import { Badge, DueDate } from './CaseDisplay'
import ToothChart from './ToothChart'

export default function CaseDetail({ entry, detailTitle, backHref }) {
  return (
    <section className="case-detail">
      <a className="back-link" href={backHref}>{backHref === '#register' ? 'Back to Register' : 'Back to doctor profile'}</a>
      <h1 ref={detailTitle} tabIndex={-1}>{entry.number}</h1>
      <p className="detail-doctor">{entry.doctor}<span className="metadata">{entry.clinic}</span></p>
      <dl className="detail-fields">
        <div><dt>Patient name</dt><dd>{entry.patientName}</dd></div>
        <div><dt>Due date</dt><dd><DueDate entry={entry} /></dd></div>
        <div><dt>Status</dt><dd><Badge>{entry.status}</Badge></dd></div>
      </dl>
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
          {entry.received && (
            <>
              <h2>History</h2>
              <p>Received <span className="metadata">Sample intake</span></p>
            </>
          )}
        </>
      )}
    </section>
  )
}
