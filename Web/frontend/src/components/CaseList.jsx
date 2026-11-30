import { Pencil } from 'lucide-react'
import { Badge, DueDate } from './CaseDisplay'
import CancelCase from './CancelCase'
import ToothChart from './ToothChart'

function CaseWork({ items, pending, showType = false }) {
  if (pending) return <span className="metadata">Loading…</span>
  return (
    <ol className={`work-summary${items.length > 1 ? ' work-summary--numbered' : ''}`}>
      {items.map((item) => (
        <li key={item.id}>
          {showType ? (
            <>{item.type === 'Other' ? `Other: ${item.description}` : item.type} × {item.quantity}</>
          ) : Object.values(item.teeth ?? {}).some(Boolean) ? (
            <ToothChart values={item.teeth} compact />
          ) : <span className="work-summary-empty">No teeth specified</span>}
        </li>
      ))}
    </ol>
  )
}

function CaseRowActions({ entry, onCancelCase, onOpen }) {
  return (
    <div className="case-row-actions">
      {entry.status !== 'Delivered' && entry.status !== 'Cancelled' && (
        <a className="case-row-action" href={`#case/${entry.number}/edit?from=register`}
          aria-label={`Edit case ${entry.number}`} title="Edit case" onClick={onOpen}>
          <Pencil size={16} aria-hidden="true" />
        </a>
      )}
      <CancelCase entry={entry} onCancelCase={onCancelCase} compact />
    </div>
  )
}

export default function CaseList({ cases, onOpen, onCancelCase, fromDoctor }) {
  function caseLink(entry) {
    const origin = fromDoctor ? `?fromDoctor=${encodeURIComponent(fromDoctor)}` : ''
    return <a className="case-link" href={`#case/${entry.number}${origin}`} onClick={onOpen}>{entry.number}</a>
  }

  return (
    <>
      <table className="case-table">
        <thead>
          <tr>
            <th scope="col">Case number</th><th scope="col">Doctor</th>
            <th scope="col" className="patient-column">Clinic reference</th><th scope="col">Work type</th><th scope="col">Work requested</th>
            <th scope="col">Due date</th><th scope="col">Status</th>
            {onCancelCase && <th scope="col">Actions</th>}
          </tr>
        </thead>
        <tbody>
          {cases.map((entry) => (
            <tr key={entry.number}>
              <th scope="row">{caseLink(entry)}<span className="tablet-patient">Ref: {entry.clinicReference}</span></th>
              <td>{entry.doctor}<span className="metadata">{entry.clinic}</span></td>
              <td className="patient-column">{entry.clinicReference}</td>
              <td><CaseWork items={entry.items} pending={entry.workPending} showType /></td>
              <td><CaseWork items={entry.items} pending={entry.workPending} /></td>
              <td><DueDate entry={entry} /></td>
              <td><Badge>{entry.status}</Badge></td>
              {onCancelCase && <td><CaseRowActions entry={entry} onCancelCase={onCancelCase} onOpen={onOpen} /></td>}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="case-cards" aria-label="Cases">
        {cases.map((entry) => (
          <li key={entry.number} className="case-card">
            {caseLink(entry)}
            <DueDate entry={entry} />
            <div className="card-doctor">{entry.doctor}<span className="metadata">Ref: {entry.clinicReference}</span></div>
            <Badge>{entry.status}</Badge>
            <div className="card-work">
              <div><span className="metadata">Work type</span><CaseWork items={entry.items} pending={entry.workPending} showType /></div>
              <div><span className="metadata">Work requested</span><CaseWork items={entry.items} pending={entry.workPending} /></div>
            </div>
            {onCancelCase && <CaseRowActions entry={entry} onCancelCase={onCancelCase} onOpen={onOpen} />}
          </li>
        ))}
      </ul>
    </>
  )
}
