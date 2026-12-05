import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, Plus } from 'lucide-react'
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
  const edited = useRef(false)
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
    edited.current = true
    setDraft((previous) => ({ ...previous, [key]: value }))
  }

  function updateItem(id, key, value) {
    edited.current = true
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
    edited.current = true
    const id = crypto.randomUUID()
    pendingItem.current = id
    setDraft((previous) => ({ ...previous, items: [...previous.items, newItem(id)] }))
  }

  function removeItem(id) {
    edited.current = true
    setDraft((previous) => ({ ...previous, items: previous.items.filter((item) => item.id !== id) }))
  }

  const title = entry ? 'Edit case' : original ? 'New remake' : 'New case'
  const [formPath, formQuery] = formHref.split('?')
  const inlineHref = `${formPath}/add-doctor${formQuery ? `?${formQuery}` : ''}`

  const closeDoctor = useCallback(() => {
    if (submitted.current) return
    if (openedDoctor.current) {
      window.history.back()
    } else {
      openedDoctor.current = true
      window.location.replace(formHref)
    }
  }, [formHref])

  useEffect(() => {
    function handleBack(event) {
      if (event.defaultPrevented) return
      if (submitted.current) {
        event.preventDefault()
      } else if (addingDoctor) {
        event.preventDefault()
        closeDoctor()
      } else if (edited.current && !window.confirm('Discard unsaved changes to this case?')) {
        event.preventDefault()
      }
    }
    window.addEventListener('gd-android-back', handleBack)
    return () => window.removeEventListener('gd-android-back', handleBack)
  }, [addingDoctor, closeDoctor])

  async function selectDoctor(doctor) {
    submitted.current = true
    try {
      const saved = await onAddDoctor(doctor)
      update('doctorId', saved.id)
    } finally {
      submitted.current = false
    }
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

  const isNewCase = !entry && !original

  return (
    <>
      <form className={`${isNewCase ? 'min-[1024px]:max-w-none' : ''} max-w-[760px] [&_:is(input,select)]:user-invalid:border-[#ffb4ac]`} onSubmit={submit}>
        <a className="mb-3 inline-flex min-h-11 items-center gap-2" href={backHref}>
          {backHref === '#register' ? <><ArrowLeft className="shrink-0" size={16} aria-hidden="true" />Back to Register</> : 'Back to case'}
        </a>
        <h1>{title}</h1>
        {original && <p>Remake of {original.number}</p>}
        <section className={`my-4 grid gap-4 rounded-[10px] bg-surface p-4 ${isNewCase && doctors.length > 0 ? 'min-[1024px]:grid-cols-2' : ''}`} aria-labelledby="intake-doctor">
          <div className="col-span-full flex flex-wrap items-center justify-between gap-3">
            <h2 id="intake-doctor">Doctor</h2>
            {!fixedDoctor && <a className="inline-flex min-h-10 w-fit items-center gap-2 rounded-[6px] border border-solid px-3 py-2 font-semibold no-underline narrow:min-h-11 border-control-border bg-surface hover:bg-hover" href={inlineHref} onClick={() => { openedDoctor.current = true }}>
              <Plus className="shrink-0" size={16} aria-hidden="true" />Add doctor
            </a>}
          </div>
          <label className="grid min-w-0 gap-1 font-semibold [&_:is(select,input,textarea)]:w-full [&_:is(select,input,textarea)]:min-w-0 [&_:is(select,input,textarea)]:font-normal"><span id="referring-doctor-label">Referring doctor</span>
            <select ref={doctorField} aria-labelledby="referring-doctor-label" required disabled={fixedDoctor} value={draft.doctorId} onChange={(event) => update('doctorId', event.target.value)}>
              <option value="">Select a doctor</option>
              {doctors.map(({ id, name, clinic }) => <option key={id} value={id}>{name} · {clinic}</option>)}
            </select>
          </label>
          {selectedDoctor && <span className="hidden text-muted narrow:block">{selectedDoctor.name} · {selectedDoctor.clinic}</span>}
          {doctors.length === 0 && <p role="status">No registered doctors available. Add a doctor to continue.</p>}
          <TextField label="Clinic reference" required pattern=".*\S.*" value={draft.clinicReference} onChange={(value) => update('clinicReference', value)} />
        </section>
        <section className="my-4 grid gap-4 rounded-[10px] bg-surface p-4" aria-labelledby="intake-work">
          <h2 id="intake-work">Work requested</h2>
          {draft.items.map((item, index) => (
            <fieldset className="m-0 grid min-w-0 gap-3 rounded-[6px] border border-solid border-divider p-3 [&>legend]:px-1 [&>legend]:font-semibold [&_button]:justify-self-start [&_summary]:cursor-pointer [&_summary]:py-3" key={item.id}>
              <legend>Work item {index + 1}</legend>
              <div className="grid grid-cols-[minmax(0,1fr)_88px] gap-3">
                <label className="grid min-w-0 gap-1 font-semibold [&_:is(select,input,textarea)]:w-full [&_:is(select,input,textarea)]:min-w-0 [&_:is(select,input,textarea)]:font-normal"><span id={`work-type-label-${item.id}`}>Work type</span>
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
              <div className="[&>span]:mb-1">
                <span className="text-[13px]/[18px] text-muted mt-1 block">Work requested</span>
                <ToothChart values={item.teeth} onChange={(teeth) => updateItem(item.id, 'teeth', teeth)} />
              </div>
              <details>
                <summary>Optional item details</summary>
                <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 narrow:grid-cols-1">
                  {itemFields.map(([key, label]) => <TextField key={key} label={label} value={item[key]} onChange={(value) => updateItem(item.id, key, value)} />)}
                </div>
              </details>
              {draft.items.length > 1 && <button type="button" onClick={() => removeItem(item.id)}>
                Remove item {index + 1}
              </button>}
            </fieldset>
          ))}
          <button type="button" className="justify-self-start" onClick={addItem}>Add item</button>
          <label className="grid min-w-0 gap-1 font-semibold [&_:is(select,input,textarea)]:w-full [&_:is(select,input,textarea)]:min-w-0 [&_:is(select,input,textarea)]:font-normal">Case instructions (optional)
            <textarea rows="3" value={draft.instructions} onChange={(event) => update('instructions', event.target.value)} />
          </label>
        </section>
        <section className="my-4 grid gap-4 rounded-[10px] bg-surface p-4" aria-labelledby="intake-dates">
          <h2 id="intake-dates">Dates</h2>
          <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 narrow:grid-cols-1">
            <TextField label="Received date" type="date" required={!entry || Boolean(entry.received)} value={draft.received} onChange={(value) => update('received', value)} />
            <TextField label="Due date" type="date" required min={draft.received} value={draft.due} onChange={(value) => update('due', value)} />
          </div>
        </section>
        {error && <p role="alert">{error}</p>}
        {unavailable && <p role="status">The case’s current status prevents this save.</p>}
        <div className="sticky bottom-0 flex justify-end bg-canvas py-3 pb-[max(12px,var(--safe-bottom))] compact-narrow:static"><button type="submit" disabled={saving || unavailable} className="inline-flex min-h-10 w-fit items-center rounded-[6px] border border-solid px-3 py-2 font-semibold no-underline narrow:min-h-11 border-transparent bg-action text-rail hover:bg-ink">
          {saving ? 'Saving…' : entry ? 'Save changes' : 'Save case'}
        </button></div>
      </form>
      <CustomWorkTypeDialog dialogRef={workTypeDialog} workTypes={workTypes} onAdd={addWorkType} />
    </>
  )
}
