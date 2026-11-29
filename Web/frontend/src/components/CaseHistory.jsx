import { getCaseHistory } from '../caseStatus'

const labDateTime = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })

export default function CaseHistory({ entry, sectionRef }) {
  return (
    <section ref={sectionRef} className="case-history" aria-labelledby="case-history-heading" tabIndex={-1}>
      <h2 id="case-history-heading">History</h2>
      <ol>
        {getCaseHistory(entry).map(({ status, previousStatus, actor, at }, index) => (
          <li key={index}>
            <strong>{previousStatus ? `${previousStatus} → ${status}` : status}</strong>
            <span className="metadata">
              {actor}{at && <> · <time dateTime={at}>{labDateTime.format(new Date(at))}</time></>}
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
