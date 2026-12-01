export default function CaseHistory({ entry, sectionRef, timezone }) {
  const labDateTime = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: timezone })
  return (
    <section ref={sectionRef} className="mt-6 [&_ol]:m-0 [&_ol]:list-none [&_ol]:p-0 [&_li]:border-b [&_li]:border-solid [&_li]:border-divider [&_li]:py-3" aria-labelledby="case-history-heading" tabIndex={-1}>
      <h2 id="case-history-heading">History</h2>
      <ol>
        {entry.history.map(({ id, status, previousStatus, actor, at, reason, note, title, changes }) => (
          <li key={id}>
            <strong>{title ?? (previousStatus ? `${previousStatus} → ${status}` : status)}</strong>
            <span className="text-[13px]/[18px] text-muted mt-1 block">
              {actor}{at && <> · <time dateTime={at}>{labDateTime.format(new Date(at))}</time></>}
            </span>
            {changes?.map(([label, before, after], changeIndex) => (
              <span className="text-[13px]/[18px] text-muted mt-1 block" key={changeIndex}>
                {label}: {before || 'Not recorded'} → {after || 'Not recorded'}
              </span>
            ))}
            {reason && <span className="text-[13px]/[18px] text-muted mt-1 block">Reason: {reason}</span>}
            {note && <p>{note}</p>}
          </li>
        ))}
      </ol>
    </section>
  )
}
