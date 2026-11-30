import { client } from './supabase'

export const statusLabel = {
  received: 'Received', in_production: 'In production', ready: 'Ready', on_hold: 'On hold',
  delivered: 'Delivered', cancelled: 'Cancelled',
}

export async function rpc(name, args) {
  const { data, error, status } = await client.rpc(name, args)
  if (error) throw Object.assign(new Error(error.message || 'The lab server could not complete this request.'), error, { status })
  return data
}

async function read(query) {
  const { data, error, status } = await query
  if (error) throw Object.assign(new Error(error.message), error, { status })
  return data
}

async function pages(load, nextCursor) {
  const results = []
  const size = 100
  let cursor = {}
  for (;;) {
    const rows = await load({ ...cursor, p_limit: size })
    results.push(...rows)
    if (rows.length < size) return results
    cursor = nextCursor(rows.at(-1))
  }
}

function mapItem(row) {
  const location = row.tooth_or_arch
  return {
    id: row.id, stored: true, type: row.work_type, quantity: row.quantity,
    description: row.other_description ?? '', material: row.material ?? '', shade: row.shade ?? '',
    instructions: row.instructions ?? '',
    teeth: location && typeof location === 'object' && !Array.isArray(location) ? location.teeth ?? location : {},
    location: typeof location === 'string' ? location : location?.location,
  }
}

export function mapDoctor(doctor) {
  return { ...doctor, phone: doctor.phone ?? '', email: doctor.email ?? '' }
}

function mapRegisterEntry(row) {
  return {
    id: row.id, version: row.version, number: row.gd_number, doctorId: row.doctor_id, doctor: row.doctor_name,
    clinic: row.clinic, clinicReference: row.clinic_reference, received: row.received_on, due: row.due_on,
    status: statusLabel[row.status], originalId: row.original_case_id,
    urgency: { overdue: 'Overdue', due_today: 'Due today' }[row.urgency],
    items: (row.work_summary ?? []).map(mapItem),
  }
}

export function loadRegisterEntry(id) {
  return read(client.from('cases')
    .select('id, version, gd_number, doctor_id, doctor:doctors(name, clinic), clinic_reference, received_on, due_on, status, original_case_id, work_items(*)')
    .eq('id', id).order('position', { referencedTable: 'work_items' }).single())
}

export function mapInsertedCase(row, today) {
  const open = row.status !== 'delivered' && row.status !== 'cancelled'
  const urgency = open && row.due_on <= today ? (row.due_on < today ? 'overdue' : 'due_today') : undefined
  const entry = mapRegisterEntry({
    ...row,
    gd_number: row.gd_number ?? `GD-${String(row.case_number).padStart(6, '0')}`,
    doctor_name: row.doctor?.name ?? '',
    clinic: row.doctor?.clinic ?? '',
    work_summary: row.work_items,
    urgency,
  })
  return { ...entry, workPending: row.work_items === undefined }
}

export async function loadLab() {
  const [cases, doctors, [clock], settings] = await Promise.all([
    pages((args) => rpc('list_register', { p_view: 'all', ...args }),
      (row) => ({ p_after_due_on: row.due_on, p_after_case_number: row.case_number })),
    pages((args) => rpc('list_doctors', args), (row) => ({ p_after_name: row.name, p_after_id: row.id })),
    rpc('lab_clock'),
    read(client.from('lab_settings').select('version').maybeSingle()),
  ])
  if (!clock || !settings) throw Object.assign(new Error('Your lab access could not be verified. Lab settings may not be provisioned for this dataset.'), { status: 403 })
  return {
    clock: { ...clock, version: settings.version },
    doctors: doctors.map(mapDoctor),
    entries: cases.map(mapRegisterEntry),
  }
}

const historyFields = {
  doctor_id: 'Referring doctor', clinic_reference: 'Clinic reference', received_on: 'Received date',
  due_on: 'Due date', instructions: 'Case instructions', held_from_status: 'Resume status', hold_reason: 'Hold reason',
}

function describeItem(item) {
  if (!item) return null
  const mapped = mapItem(item)
  const teeth = ['upperRight', 'upperLeft', 'lowerRight', 'lowerLeft']
    .map((key, index) => mapped.teeth[key] && `${['Upper right', 'Upper left', 'Lower right', 'Lower left'][index]}: ${mapped.teeth[key]}`)
  return [`${mapped.quantity} × ${mapped.description || mapped.type}`, ...teeth, mapped.location,
    mapped.material, mapped.shade, mapped.instructions].filter(Boolean).join(' · ')
}

function mapEvent(row, doctors) {
  const fields = row.changes.fields ?? {}
  const value = (key, input) => {
    if (key === 'held_from_status') return statusLabel[input]
    if (key === 'doctor_id') return doctors.find(({ id }) => id === input)?.name ?? input
    return input
  }
  const changes = Object.entries(fields).filter(([key]) => key !== 'status')
    .map(([key, change]) => [historyFields[key] ?? key, value(key, change.before), value(key, change.after)])
  for (const change of Object.values(row.changes.work_items ?? {})) {
    const position = change.after?.position ?? change.before?.position
    changes.push([`Work item ${position}`, describeItem(change.before), describeItem(change.after)])
  }
  return {
    id: row.id, actor: row.actor_name, at: row.occurred_at, reason: row.reason, note: row.note, changes,
    title: { edited: 'Case edited', note: 'Note added', reopened: 'Case reopened' }[row.kind],
    status: statusLabel[fields.status?.after] ?? statusLabel[row.kind],
    previousStatus: statusLabel[fields.status?.before],
  }
}

export async function loadCase(id, doctors) {
  const [row, history] = await Promise.all([
    read(client.from('cases').select('version, status, held_from_status, hold_reason, instructions, work_items(*)').eq('id', id).single()),
    pages((args) => rpc('list_case_history', { p_case_id: id, ...args }),
      (event) => ({ p_before_event_number: event.event_number })),
  ])
  return {
    version: row.version, status: statusLabel[row.status], heldFromStatus: statusLabel[row.held_from_status],
    holdReason: row.hold_reason, instructions: row.instructions,
    items: row.work_items.sort((left, right) => left.position - right.position).map(mapItem),
    history: history.map((event) => mapEvent(event, doctors)),
  }
}

export function doctorInput(doctor, editing) {
  return {
    p_name: doctor.name, p_clinic: doctor.clinic, p_phone: doctor.phone, p_email: doctor.email,
    ...(editing && { p_doctor_id: doctor.id, p_expected_version: doctor.version }),
  }
}

export function caseInput(draft, entry, original) {
  return {
    p_doctor_id: draft.doctorId, p_clinic_reference: draft.clinicReference, p_received_on: draft.received,
    p_due_on: draft.due, p_instructions: draft.instructions,
    p_work_items: draft.items.map((item) => ({
      ...(item.stored && !original && { id: item.id }),
      work_type: item.type, quantity: item.quantity, other_description: item.description,
      tooth_or_arch: { teeth: item.teeth, ...(item.location && { location: item.location }) },
      material: item.material, shade: item.shade, instructions: item.instructions,
    })),
    ...(entry && { p_case_id: entry.id, p_expected_version: entry.version }),
    ...(original && { p_original_case_id: original.id, p_expected_version: original.version }),
  }
}
