export const nextCaseSteps = {
  Received: { label: 'Start production', status: 'In production' },
  'In production': { label: 'Mark ready', status: 'Ready' },
  Ready: { label: 'Mark delivered', status: 'Delivered' },
}

export function getPrimaryCaseStep(entry) {
  if (entry.status !== 'On hold') return nextCaseSteps[entry.status]
  if (!nextCaseSteps[entry.heldFromStatus]) return undefined
  return { label: entry.heldFromStatus === 'In production' ? 'Resume production' : `Resume to ${entry.heldFromStatus}`, status: entry.heldFromStatus }
}
