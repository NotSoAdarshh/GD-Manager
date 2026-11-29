function describeItem(item) {
  const type = item.type === 'Other' ? item.description : item.type
  const teeth = {
    upperRight: 'Upper right', upperLeft: 'Upper left', lowerRight: 'Lower right', lowerLeft: 'Lower left',
  }
  const notation = Object.entries(teeth).map(([key, label]) => item.teeth?.[key] && `${label}: ${item.teeth[key]}`)
  return [`${item.quantity} × ${type}`, ...notation, item.location, item.material, item.shade, item.instructions]
    .filter(Boolean).join(' · ')
}

export function describeCaseEdits(entry, draft) {
  const fields = [
    ['Patient name', entry.patientName, draft.patientName],
    ['Doctor', entry.doctor, draft.doctor],
    ['Clinic', entry.clinic, draft.clinic],
    ['Received date', entry.received, draft.received],
    ['Due date', entry.due, draft.due],
    ['Case instructions', entry.instructions, draft.instructions],
  ]
  const previousItems = new Map(entry.items.map((item) => [item.id, item]))
  const nextItems = new Map(draft.items.map((item) => [item.id, item]))
  for (const id of new Set([...previousItems.keys(), ...nextItems.keys()])) {
    const before = previousItems.get(id)
    const after = nextItems.get(id)
    const index = after ? draft.items.indexOf(after) : entry.items.indexOf(before)
    fields.push([`Work item ${index + 1}`, before && describeItem(before), after && describeItem(after)])
  }
  return fields.filter(([, before, after]) => (before ?? '') !== (after ?? ''))
}
