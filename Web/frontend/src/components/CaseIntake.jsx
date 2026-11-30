import { useEffect, useRef, useState } from 'react'
import CustomWorkTypeDialog from './CustomWorkTypeDialog'
import DoctorForm from './DoctorForm'
import TextField from './TextField'
import ToothChart from './ToothChart'

const itemFields = [
  ['material', 'Material'],
  ['shade', 'Shade'],
  ['instructions', 'Item instructions'],
]

function newItem(id) {
  return { id, type: '', quantity: '1', description: '', teeth: {}, material: '', shade: '', instructions: '' }
}

export default function CaseIntake({ entry, original, formHref, backHref, addingDoctor, doctors, initialDoctorId, receivedDefault, workTypes, onAddWorkType, onAddDoctor, onSave }) {
  const [draft, setDraft] = useState(() => entry ? {
    doctorId: entry.doctorId, clinicReference: entry.clinicReference, received: entry.received ?? '',
    expectedVersion: entry.version,
    due: entry.due, instructions: entry.instructions ?? '',
    items: entry.items.map((item) => ({ ...newItem(item.id), ...item })),
  } : {
    doctorId: original?.doctorId ?? initialDoctorId ?? '', clinicReference: original?.clinicReference ?? '',
    expectedVersion: original?.version, received: receivedDefault, due: '', instructions: '', items: [newItem(0)],
  })
  const doctorField = useRef(null)
  const pendingItem = useRef(null)
  const workTypeDialog = useRef(null)
  const workTypeItem = useRef(null)
  const openedDoctor = useRef(false)
  const submitted = useRef(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const selectedDoctor = doctors.find(({ id }) => id === draft.doctorId)
  const fixedDoctor = Boolean(original || entry?.originalId)
  const unavailable = ['Delivered', 'Cancelled'].includes(entry?.status) || (original && original.status !== 'Delivered')

  useEffect(() => {
    if (addingDoctor) {
      window.scrollTo(0, 0)
    } else if (openedDoctor.current) {
      doctorField.current?.focus()
      openedDoctor.current = false
    } else {
      doctorField.current?.focus()
    }
  }, [addingDoctor])

  useEffect(() => {
    if (pendingItem.current !== null) {
      document.getElementById(`work-type-${pendingItem.current}`)?.focus()
      pendingItem.current = null
    }
  }, [draft.items])

  function update(key, value) {
    setDraft((previous) => ({ ...previous, [key]: value }))
  }

  function updateItem(id, key, value) {
    setDraft((previous) => ({
      ...previous, items: previous.items.map((item) => item.id === id ? { ...item, [key]: value } : item),
    }))
  }

  function openWorkTypeDialog(id) {
    workTypeItem.current = id
    workTypeDialog.current.showModal()
  }

  function addWorkType(type) {
    onAddWorkType(type)
    pendingItem.current = workTypeItem.current
    updateItem(workTypeItem.current, 'type', type)
  }

  function addItem() {
    const id = crypto.randomUUID()
    pendingItem.current = id
    setDraft((previous) => ({ ...previous, items: [...previous.items, newItem(id)] }))
  }

  const title = entry ? 'Edit case' : original ? 'New remake' : 'New case'
  const [formPath, formQuery] = formHref.split('?')
  const inlineHref = `${formPath}/add-doctor${formQuery ? `?${formQuery}` : ''}`

  function closeDoctor() {
    if (openedDoctor.current) {
      window.history.back()
    } else {
      openedDoctor.current = true
      window.location.replace(formHref)
    }
  }

  async function selectDoctor(doctor) {
    const saved = await onAddDoctor(doctor)
    update('doctorId', saved.id)
    closeDoctor()
  }

  async function submit(event) {
    event.preventDefault()
    if (submitted.current || unavailable) return
    submitted.current = true
    setSaving(true)
    setError('')
    try {
      await onSave({
        ...draft,
        clinicReference: draft.clinicReference.trim(),
        items: draft.items.map((item) => ({
          ...item, quantity: Number(item.quantity), description: item.description.trim(),
          teeth: Object.fromEntries(Object.entries(item.teeth).map(([quadrant, numbers]) => [quadrant, String(numbers ?? '').trim()])),
        })),
      })
    } catch (failure) {
      setError(failure.message)
    } finally {
      submitted.current = false
      setSaving(false)
    }
  }

  if (addingDoctor) return <DoctorForm doctors={doctors} onSave={selectDoctor} onCancel={closeDoctor} backLabel={`Back to ${title}`} />

  return (
    <>
      <form className="intake" onSubmit={submit}>
        <a className="back-link" href={backHref}>{backHref === "#register" ? "Back to Register" : "Back to case"}</a>
        <h1>{title}</h1>
        {original && <p>Remake of {original.number}</p>}
        <section className="intake-group" aria-labelledby="intake-doctor">
          <div className="page-heading">
            <h2 id="intake-doctor">Doctor</h2>
            {!fixedDoctor && <a className="secondary-action" href={inlineHref} onClick={() => { openedDoctor.current = true }}>Add doctor</a>}
          </div>
          <label className="field"><span id="referring-doctor-label">Referring doctor</span>
            <select ref={doctorField} aria-labelledby="referring-doctor-label" required disabled={fixedDoctor} value={draft.doctorId} onChange={(event) => update('doctorId', event.target.value)}>
              <option value="">Select a doctor</option>
              {doctors.map(({ id, name, clinic }) => <option key={id} value={id}>{name} · {clinic}</option>)}
            </select>
          </label>
          {selectedDoctor && <span className="doctor-selection">{selectedDoctor.name} · {selectedDoctor.clinic}</span>}
          {doctors.length === 0 && <p role="status">No registered doctors available. Add a doctor to continue.</p>}
          <TextField label="Clinic reference" required pattern=".*\S.*" value={draft.clinicReference} onChange={(value) => update('clinicReference', value)} />
        </section>
        <section className="intake-group" aria-labelledby="intake-work">
          <h2 id="intake-work">Work requested</h2>
          {draft.items.map((item, index) => (
            <fieldset className="work-item" key={item.id}>
              <legend>Work item {index + 1}</legend>
              <div className="work-fields">
                <label className="field"><span id={`work-type-label-${item.id}`}>Work type</span>
                  <select id={`work-type-${item.id}`} aria-labelledby={`work-type-label-${item.id}`} required value={item.type} onChange={(event) => updateItem(item.id, 'type', event.target.value)}>
                    <option value="">Select work type</option>
                    {workTypes.map((type) => <option key={type}>{type}</option>)}
                  </select>
                </label>
                <TextField label="Quantity" type="number" required min="1" step="1" value={item.quantity}
                  onChange={(value) => updateItem(item.id, 'quantity', value)} />
              </div>
              <button type="button" className="justify-self-start" onClick={() => openWorkTypeDialog(item.id)}>
                Add work type
              </button>
              {item.type === 'Other' && <TextField label="Description" required pattern=".*\S.*" value={item.description}
                onChange={(value) => updateItem(item.id, 'description', value)} />}
              <div className="intake-work-request">
                <span className="metadata">Work requested</span>
                <ToothChart values={item.teeth} onChange={(teeth) => updateItem(item.id, 'teeth', teeth)} />
              </div>
              <details>
                <summary>Optional item details</summary>
                <div className="item-details">
                  {itemFields.map(([key, label]) => <TextField key={key} label={label} value={item[key]} onChange={(value) => updateItem(item.id, key, value)} />)}
                </div>
              </details>
              {draft.items.length > 1 && <button type="button" onClick={() => update('items', draft.items.filter(({ id }) => id !== item.id))}>
                Remove item {index + 1}
              </button>}
            </fieldset>
          ))}
          <button type="button" className="justify-self-start" onClick={addItem}>Add item</button>
          <label className="field">Case instructions (optional)
            <textarea rows="3" value={draft.instructions} onChange={(event) => update('instructions', event.target.value)} />
          </label>
        </section>
        <section className="intake-group" aria-labelledby="intake-dates">
          <h2 id="intake-dates">Dates</h2>
          <div className="date-fields">
            <TextField label="Received date" type="date" required={!entry || Boolean(entry.received)} value={draft.received} onChange={(value) => update('received', value)} />
            <TextField label="Due date" type="date" required min={draft.received} value={draft.due} onChange={(value) => update('due', value)} />
          </div>
        </section>
        {error && <p role="alert">{error}</p>}
        {unavailable && <p role="status">The case’s current status prevents this save.</p>}
        <div className="intake-actions"><button type="submit" disabled={saving || unavailable} className="primary-action">
          {saving ? 'Saving…' : entry ? 'Save changes' : 'Save case'}
        </button></div>
      </form>
      <CustomWorkTypeDialog dialogRef={workTypeDialog} workTypes={workTypes} onAdd={addWorkType} />
    </>
  )
}
