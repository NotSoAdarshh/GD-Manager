const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function formatDate(date) {
  const [year, month, day] = date.split('-')
  return `${Number(day)} ${months[Number(month) - 1]} ${year}`
}

const badgeColors = {
  'in-production': 'bg-[#26354d] text-[#b7cdff]',
  'ready': 'bg-[#243a30] text-[#a9e1bf]',
  'on-hold': 'bg-amber-surface text-amber-ink',
  'due-today': 'bg-amber-surface text-amber-ink',
  'overdue': 'bg-[#462b2b] text-[#ffb4ac]',
}

export function Badge({ children }) {
  return <span className={`case-status-badge inline-block w-fit rounded-full px-2 py-0.5 text-[13px]/[18px] whitespace-nowrap ${badgeColors[children.toLowerCase().replaceAll(' ', '-')] ?? 'bg-[#353535] text-[#d0d0d0]'}`}>{children}</span>
}

export function DueDate({ entry }) {
  return (
    <div className="case-due-date whitespace-nowrap tabular-nums grid justify-items-start gap-1">
      <time dateTime={entry.due}>{formatDate(entry.due)}</time>
      {entry.urgency && <Badge>{entry.urgency}</Badge>}
    </div>
  )
}

