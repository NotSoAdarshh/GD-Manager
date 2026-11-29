import { Badge, DueDate } from './CaseDisplay'

export default function Dashboard({ entries, titleRef, onOpenCase }) {
  const open = entries.filter(({ status }) => status !== 'Delivered' && status !== 'Cancelled')
  const overdue = open.filter(({ urgency }) => urgency === 'Overdue')
  const dueToday = open.filter(({ urgency }) => urgency === 'Due today')
  const dueQueue = [...overdue, ...dueToday]
    .sort((left, right) => left.due.localeCompare(right.due) || left.number.localeCompare(right.number))
    .slice(0, 5)
  const views = [
    { label: 'Overdue', count: overdue.length, href: '#register?view=overdue' },
    { label: 'Due today', count: dueToday.length, href: '#register?view=due-today' },
    { label: 'Open cases', count: open.length, href: '#register?view=open' },
  ]

  return (
    <div className="dashboard">
      <h1 className="dashboard-welcome" ref={titleRef} tabIndex={-1}>
        Welcome to <span>GD Dental Lab</span>
      </h1>
      <div className="dashboard-details">
        <section className="dashboard-section" aria-labelledby="work-overview">
          <div className="page-heading">
            <h2 id="work-overview">Work overview</h2>
            <a className="primary-action" href="#new-case">New case</a>
          </div>
          <ul className="dashboard-overview">
            {views.map(({ label, count, href }) => (
              <li key={label}>
                <a href={href}>
                  <span className="text-muted">{label}</span>
                  <strong className="dashboard-count">{count}</strong>
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section className="dashboard-section" aria-labelledby="needs-attention">
          <div className="page-heading">
            <h2 id="needs-attention">Needs attention</h2>
            <a className="back-link" href="#register">View Register</a>
          </div>
          {dueQueue.length ? (
            <>
              <div className="dashboard-queue-head metadata" aria-hidden="true">
                <span>Case</span><span>Due date</span><span>Status</span>
              </div>
              <ul className="dashboard-queue">
                {dueQueue.map((entry) => (
                  <li key={entry.number}>
                    <div className="dashboard-case">
                      <a className="case-link" href={`#case/${entry.number}?from=dashboard`} onClick={onOpenCase}>
                        {entry.number}
                      </a>
                      <span className="metadata">{entry.doctor}</span>
                    </div>
                    <DueDate entry={entry} />
                    <Badge>{entry.status}</Badge>
                  </li>
                ))}
              </ul>
            </>
          ) : <p className="metadata">No overdue cases or cases due today.</p>}
        </section>
      </div>
    </div>
  )
}
