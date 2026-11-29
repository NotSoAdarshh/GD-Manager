const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function formatDate(date) {
  const [year, month, day] = date.split('-')
  return `${Number(day)} ${months[Number(month) - 1]} ${year}`
}

export function Badge({ children }) {
  return <span className={`badge badge--${children.toLowerCase().replaceAll(' ', '-')}`}>{children}</span>
}

export function DueDate({ entry }) {
  return (
    <div className="due-date">
      <time dateTime={entry.due}>{formatDate(entry.due)}</time>
      {entry.urgency && <Badge>{entry.urgency}</Badge>}
    </div>
  )
}

