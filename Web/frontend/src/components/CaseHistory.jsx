export default function CaseHistory({ entry, sectionRef, timezone }) {
  const labDateTime = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: timezone })
  return (
    <section ref={sectionRef} className="case-history" aria-labelledby="case-history-heading" tabIndex={-1}>
      <h2 id="case-history-heading">History</h2>
      <ol>
        {entry.history.map(({ id, status, previousStatus, actor, at, reason, note, title, changes }) => (
          <li key={id}>
            <strong>{title ?? (previousStatus ? `${previousStatus} → ${status}` : status)}</strong>
            <span className="metadata">
              {actor}{at && <> · <time dateTime={at}>{labDateTime.format(new Date(at))}</time></>}
            </span>
            {changes?.map(([label, before, after], changeIndex) => (
              <span className="metadata" key={changeIndex}>
                {label}: {before || 'Not recorded'} → {after || 'Not recorded'}
              </span>
            ))}
            {reason && <span className="metadata">Reason: {reason}</span>}
            {note && <p>{note}</p>}
          </li>
        ))}
      </ol>
    </section>
  )
}
