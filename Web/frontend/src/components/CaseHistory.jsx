import { getCaseHistory } from '../caseStatus'

const labDateTime = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })

export default function CaseHistory({ entry, sectionRef }) {
  return (
    <section ref={sectionRef} className="case-history" aria-labelledby="case-history-heading" tabIndex={-1}>
      <h2 id="case-history-heading">History</h2>
      <ol>
        {getCaseHistory(entry).map(({ status, previousStatus, actor, at, reason, title, changes }, index) => (
          <li key={index}>
            <strong>{title ?? (previousStatus ? `${previousStatus} → ${status}` : status)}</strong>
            <span className="metadata">
              {actor}{at && <> · <time dateTime={at}>{labDateTime.format(new Date(at))}</time></>}
            </span>
            {changes?.map(([label, before, after], changeIndex) => (
              <span className="metadata" key={changeIndex}>
                {label}: {before || 'Not recorded'} → {after || 'Not recorded'}
              </span>
            ))}
            {reason && <span className="metadata">Hold reason: {reason}</span>}
          </li>
        ))}
      </ol>
    </section>
  )
}
