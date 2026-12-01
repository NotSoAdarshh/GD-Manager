import { Pencil } from 'lucide-react'
import { Badge, DueDate } from './CaseDisplay'
import CancelCase from './CancelCase'
import ToothChart from './ToothChart'

function CaseWork({ items, pending, showType = false }) {
  if (pending) return <span className="text-[13px]/[18px] text-muted mt-1 block">Loading…</span>
  return (
    <ol className={`m-0 grid gap-2 py-0 pr-0 wrap-anywhere ${items.length > 1 ? 'list-decimal pl-4' : 'list-none pl-0'}`}>
      {items.map((item) => (
        <li key={item.id}>
          {showType ? (
            <>{item.type === 'Other' ? `Other: ${item.description}` : item.type} × {item.quantity}</>
          ) : Object.values(item.teeth ?? {}).some(Boolean) ? (
            <ToothChart values={item.teeth} compact />
          ) : <span className="text-muted">No teeth specified</span>}
        </li>
      ))}
    </ol>
  )
}

function CaseRowActions({ entry, onCancelCase, onOpen }) {
  return (
    <div className="grid w-fit gap-1 narrow:col-span-full">
      {entry.status !== 'Delivered' && entry.status !== 'Cancelled' && (
        <a className="inline-flex size-8 items-center justify-center rounded-[6px] border border-solid border-control-border bg-transparent p-0 text-ink hover:bg-hover narrow:size-11" href={`#case/${entry.number}/edit?from=register`}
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
    return <a className="case-list-link whitespace-nowrap tabular-nums font-[650]" href={`#case/${entry.number}${origin}`} onClick={onOpen}>{entry.number}</a>
  }

  return (
    <>
      <table className="w-full border-collapse narrow:hidden [&_:is(th,td)]:border-b [&_:is(th,td)]:border-solid [&_:is(th,td)]:border-divider [&_:is(th,td)]:px-2 [&_:is(th,td)]:py-3 [&_:is(th,td)]:text-left [&_:is(th,td)]:align-top [&_thead]:bg-surface [&_thead]:text-muted [&_tbody_tr]:hover:bg-hover [&_tbody_tr]:focus-within:bg-hover">
        <thead>
          <tr>
            <th scope="col">Case number</th><th scope="col">Doctor</th>
            <th scope="col" className="tablet:hidden">Clinic reference</th><th scope="col">Work type</th><th scope="col">Work requested</th>
            <th scope="col">Due date</th><th scope="col">Status</th>
            {onCancelCase && <th scope="col">Actions</th>}
          </tr>
        </thead>
        <tbody>
          {cases.map((entry) => (
            <tr key={entry.number}>
              <th scope="row">{caseLink(entry)}<span className="text-[13px]/[18px] text-muted hidden tablet:mt-1 tablet:block">Ref: {entry.clinicReference}</span></th>
              <td>{entry.doctor}<span className="text-[13px]/[18px] text-muted mt-1 block">{entry.clinic}</span></td>
              <td className="tablet:hidden">{entry.clinicReference}</td>
              <td><CaseWork items={entry.items} pending={entry.workPending} showType /></td>
              <td><CaseWork items={entry.items} pending={entry.workPending} /></td>
              <td><DueDate entry={entry} /></td>
              <td><Badge>{entry.status}</Badge></td>
              {onCancelCase && <td><CaseRowActions entry={entry} onCancelCase={onCancelCase} onOpen={onOpen} /></td>}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="m-0 hidden list-none gap-2 p-0 narrow:grid" aria-label="Cases">
        {cases.map((entry) => (
          <li key={entry.number} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2 rounded-[10px] bg-surface px-3 pt-2 pb-3 [&_.case-list-link]:flex [&_.case-list-link]:min-h-11 [&_.case-list-link]:w-fit [&_.case-list-link]:items-center [&_.case-due-date]:justify-items-end [&_.case-due-date_time]:before:content-['Due_'] [&>.case-status-badge]:justify-self-end">
            {caseLink(entry)}
            <DueDate entry={entry} />
            <div className="card-doctor">{entry.doctor}<span className="text-[13px]/[18px] text-muted mt-1 block">Ref: {entry.clinicReference}</span></div>
            <Badge>{entry.status}</Badge>
            <div className="col-span-full grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-3">
              <div><span className="text-[13px]/[18px] text-muted mt-1 block">Work type</span><CaseWork items={entry.items} pending={entry.workPending} showType /></div>
              <div><span className="text-[13px]/[18px] text-muted mt-1 block">Work requested</span><CaseWork items={entry.items} pending={entry.workPending} /></div>
            </div>
            {onCancelCase && <CaseRowActions entry={entry} onCancelCase={onCancelCase} onOpen={onOpen} />}
          </li>
        ))}
      </ul>
    </>
  )
}
