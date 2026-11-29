export const nextCaseSteps = {
  Received: { label: 'Start production', status: 'In production' },
  'In production': { label: 'Mark ready', status: 'Ready' },
  Ready: { label: 'Mark delivered', status: 'Delivered' },
}

export function getCaseHistory(entry) {
  return entry.history ?? [{ status: entry.status, actor: 'Sample case' }]
}
