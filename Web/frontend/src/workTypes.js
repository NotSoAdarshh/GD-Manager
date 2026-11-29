export const builtInWorkTypes = ['Crown', 'Bridge', 'Denture', 'Repair', 'Other']

export function normalizeWorkType(name) {
  return name.trim().replace(/\s+/g, ' ')
}
