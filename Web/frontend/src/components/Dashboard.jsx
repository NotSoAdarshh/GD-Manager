import { Plus } from 'lucide-react'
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
    <div className="mx-auto grid max-w-[1280px] gap-6 min-[1024px]:min-h-[clamp(0px,calc(100dvh-64px),640px)] min-[1024px]:grid-cols-2 min-[1024px]:content-center min-[1024px]:items-start min-[1024px]:gap-8">
      <h1 className="text-[32px]/[1.08] font-semibold tracking-[-.03em] min-[1024px]:pt-6 min-[1024px]:text-[clamp(36px,3.6vw,60px)]/[1.08] min-[1024px]:[&_span]:block" ref={titleRef} tabIndex={-1}>
        Welcome to <span>GD Dental Lab</span>
      </h1>
      <div className="min-w-0 rounded-[10px] bg-surface p-6 narrow:p-4">
        <section aria-labelledby="work-overview">
          <div className="flex flex-wrap items-center justify-between gap-3 min-h-11">
            <h2 id="work-overview">Work overview</h2>
            <a className="inline-flex min-h-10 w-fit items-center gap-2 rounded-[6px] border border-solid px-3 py-2 font-semibold no-underline narrow:min-h-11 border-transparent bg-action text-rail hover:bg-ink" href="#new-case">
              <Plus className="shrink-0" size={16} aria-hidden="true" />New case
            </a>
          </div>
          <ul className="mx-0 mt-3 mb-0 list-none p-0 grid grid-cols-3 border-y border-solid border-divider narrow:grid-cols-1 [&_li+li]:border-l [&_li+li]:border-solid [&_li+li]:border-divider [&_li+li]:narrow:border-l-0 [&_li+li]:narrow:border-t">
            {views.map(({ label, count, href }) => (
              <li key={label}>
                <a className="flex min-h-11 flex-col justify-center gap-1 px-3 py-3 no-underline hover:bg-hover narrow:flex-row narrow:items-center narrow:justify-between narrow:px-0 narrow:py-2" href={href}>
                  <span className="text-muted">{label}</span>
                  <strong className="text-[18px]/[24px] font-semibold tabular-nums">{count}</strong>
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-6" aria-labelledby="needs-attention">
          <div className="flex flex-wrap items-center justify-between gap-3 min-h-11">
            <h2 id="needs-attention">Needs attention</h2>
            <a className="mb-0 inline-flex min-h-11 items-center" href="#register">View Register</a>
          </div>
          {dueQueue.length ? (
            <>
              <div className="grid grid-cols-[minmax(0,1fr)_minmax(96px,0.65fr)_104px] items-start gap-3 mt-3 pb-2 narrow:hidden text-[13px]/[18px] text-muted" aria-hidden="true">
                <span>Case</span><span>Due date</span><span>Status</span>
              </div>
              <ul className="m-0 list-none p-0">
                {dueQueue.map((entry) => (
                  <li className="grid grid-cols-[minmax(0,1fr)_minmax(96px,0.65fr)_104px] items-start gap-3 border-t border-solid border-divider py-3 narrow:grid-cols-[minmax(0,1fr)_auto] narrow:[&>.case-status-badge]:col-start-1 narrow:[&_.case-due-date]:justify-items-end" key={entry.number}>
                    <div>
                      <a className="whitespace-nowrap tabular-nums font-[650] inline-flex underline narrow:min-h-11 narrow:items-center" href={`#case/${entry.number}?from=dashboard`} onClick={onOpenCase}>
                        {entry.number}
                      </a>
                      <span className="text-[13px]/[18px] text-muted mt-1 block">{entry.doctor}</span>
                    </div>
                    <DueDate entry={entry} />
                    <Badge>{entry.status}</Badge>
                  </li>
                ))}
              </ul>
            </>
          ) : <p className="text-[13px]/[18px] text-muted mt-1 block">No overdue cases or cases due today.</p>}
        </section>
      </div>
    </div>
  )
}
