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

export default function CaseIntake({ entry, formHref, backHref, addingDoctor, doctors, initialDoctorId, receivedDefault, workTypes, onAddWorkType, onAddDoctor, onSave }) {
  const [draft, setDraft] = useState(() => entry ? {
    doctorId: entry.doctorId, patientName: entry.patientName, received: entry.received ?? '',
    due: entry.due, instructions: entry.instructions ?? '',
    items: entry.items.map((item) => ({ ...newItem(item.id), ...item })),
  } : {
    doctorId: initialDoctorId ?? '', patientName: '', received: receivedDefault, due: '', instructions: '', items: [newItem(0)],
  })
  const doctorField = useRef(null)
  const nextItem = useRef(Math.max(0, ...(entry?.items ?? []).map(({ id }) => id)) + 1)
  const pendingItem = useRef(null)
  const workTypeDialog = useRef(null)
  const workTypeItem = useRef(null)
  const openedDoctor = useRef(false)
  const submitted = useRef(false)
  const selectedDoctor = doctors.find(({ id }) => id === draft.doctorId)

  useEffect(() => {
    if (addingDoctor) {
      window.scrollTo(0, 0)
    } else if (openedDoctor.current) {
      doctorField.current.focus()
      openedDoctor.current = false
    } else {
      doctorField.current.focus()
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
    const id = nextItem.current++
    pendingItem.current = id
    setDraft((previous) => ({ ...previous, items: [...previous.items, newItem(id)] }))
  }

  const title = entry ? 'Edit case' : 'New case'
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

  function selectDoctor(doctor) {
    if (!doctor.id) {
      doctor = { ...doctor, id: crypto.randomUUID() }
      onAddDoctor(doctor)
    }
    update('doctorId', doctor.id)
    closeDoctor()
  }

  function submit(event) {
    event.preventDefault()
    if (submitted.current) return
    submitted.current = true
    onSave({
      ...draft,
      patientName: draft.patientName.trim(),
      items: draft.items.map((item) => ({
        ...item,
        quantity: Number(item.quantity),
        description: item.description.trim(),
        teeth: Object.fromEntries(Object.entries(item.teeth).map(([quadrant, numbers]) => [quadrant, numbers.trim()])),
      })),
    })
  }

  if (addingDoctor) return <DoctorForm doctors={doctors} onSave={selectDoctor} onCancel={closeDoctor} backLabel={`Back to ${title}`} />

  return (
    <>
      <form className="intake" onSubmit={submit}>
        <a className="back-link" href={backHref}>{backHref === "#register" ? "Back to Register" : "Back to case"}</a>
        <h1>{title}</h1>
        <p>Sample cases are kept until this page is refreshed.</p>
        <section className="intake-group" aria-labelledby="intake-doctor">
          <div className="page-heading">
            <h2 id="intake-doctor">Doctor</h2>
            <a className="secondary-action" href={inlineHref} onClick={() => { openedDoctor.current = true }}>Add doctor</a>
          </div>
          <label className="field">Referring doctor
            <select ref={doctorField} required value={draft.doctorId} onChange={(event) => update('doctorId', event.target.value)}>
              <option value="">Select a doctor</option>
              {doctors.map(({ id, name, clinic }) => <option key={id} value={id}>{name} · {clinic}</option>)}
            </select>
          </label>
          {selectedDoctor && <span className="doctor-selection">{selectedDoctor.name} · {selectedDoctor.clinic}</span>}
          {doctors.length === 0 && <p role="status">No registered doctors available. Add a doctor to continue.</p>}
          <TextField label="Patient name" required pattern=".*\S.*" value={draft.patientName} onChange={(value) => update('patientName', value)} />
        </section>
        <section className="intake-group" aria-labelledby="intake-work">
          <h2 id="intake-work">Work requested</h2>
          {draft.items.map((item, index) => (
            <fieldset className="work-item" key={item.id}>
              <legend>Work item {index + 1}</legend>
              <div className="work-fields">
                <label className="field">Work type
                  <select id={`work-type-${item.id}`} required value={item.type} onChange={(event) => updateItem(item.id, 'type', event.target.value)}>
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
        <div className="intake-actions"><button type="submit" className="primary-action">{entry ? "Save changes" : "Save case"}</button></div>
      </form>
      <CustomWorkTypeDialog dialogRef={workTypeDialog} workTypes={workTypes} onAdd={addWorkType} />
    </>
  )
}
