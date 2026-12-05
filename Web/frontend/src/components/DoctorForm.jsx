import { useEffect, useRef, useState } from 'react'
import { ArrowLeft } from 'lucide-react'

import TextField from './TextField'

const blankDoctor = { name: '', clinic: '', phone: '', email: '' }

export default function DoctorForm({ doctors, doctor, onSave, onCancel, backLabel }) {
  const backToDoctors = backLabel === 'Back to Doctors'
  const [draft, setDraft] = useState(() => ({ ...blankDoctor, ...doctor }))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const submitted = useRef(false)
  const nameInput = useRef(null)
  useEffect(() => { nameInput.current.focus() }, [])
  const name = draft.name.trim()
  const clinic = draft.clinic.trim()
  const matches = name && clinic ? doctors.filter((candidate) => candidate.id !== doctor?.id).filter((doctor) =>
    doctor.clinic.toLowerCase() === clinic.toLowerCase() &&
    (doctor.name.toLowerCase().includes(name.toLowerCase()) || name.toLowerCase().includes(doctor.name.toLowerCase())),
  ) : []

  async function submitDoctor(values) {
    if (submitted.current) return
    submitted.current = true
    setSaving(true)
    setError('')
    try {
      await onSave(values)
    } catch (failure) {
      setError(failure.message)
    } finally {
      submitted.current = false
      setSaving(false)
    }
  }

  function saveDoctor(event) {
    event.preventDefault()
    if (!event.currentTarget.reportValidity()) return
    submitDoctor({ ...doctor, version: draft.version, name, clinic, phone: draft.phone.trim(), email: draft.email.trim() })
  }

  return (
    <form className="max-w-[760px] [&_:is(input,select)]:user-invalid:border-[#ffb4ac]" onSubmit={saveDoctor}>
      <button type="button" className={`mb-3 inline-flex min-h-11 items-center gap-2${backToDoctors ? ' rounded-none border-0 bg-transparent p-0 font-normal' : ''}`} onClick={onCancel}>
        {backToDoctors && <ArrowLeft className="shrink-0" size={16} aria-hidden="true" />}
        {backLabel}
      </button>
      <h1>{doctor ? 'Edit doctor' : 'Add doctor'}</h1>
      <div className="my-4 grid gap-4 rounded-[10px] bg-surface p-4">
        <TextField label="Doctor name" ref={nameInput} required pattern=".*\S.*" value={draft.name}
          onChange={(name) => setDraft({ ...draft, name })} />
        <TextField label="Clinic" required pattern=".*\S.*" value={draft.clinic}
          onChange={(clinic) => setDraft({ ...draft, clinic })} />
        <TextField label="Phone (optional)" type="tel" value={draft.phone} onChange={(phone) => setDraft({ ...draft, phone })} />
        <TextField label="Email (optional)" type="email" value={draft.email} onChange={(email) => setDraft({ ...draft, email })} />
        {matches.length > 0 && (
          <div className="m-0 rounded-[6px] bg-amber-surface px-3 py-2 text-amber-ink [&_p]:mt-0">
            <p>Similar doctors at this clinic</p>
            {matches.map((match) => doctor || !match.active ? <span className="text-[13px]/[18px] text-muted mt-1 block" key={match.id}>{match.name} · {match.clinic}</span> : <button key={match.id} type="button" disabled={saving} onClick={() => submitDoctor(match)}>{match.name} · {match.clinic}</button>)}
          </div>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="sticky bottom-0 flex justify-end bg-canvas py-3 pb-[max(12px,var(--safe-bottom))] compact-narrow:static">
        <button type="submit" disabled={saving} className="inline-flex min-h-10 w-fit items-center rounded-[6px] border border-solid px-3 py-2 font-semibold no-underline narrow:min-h-11 border-transparent bg-action text-rail hover:bg-ink">{saving ? 'Saving…' : !doctor && matches.length ? 'Save doctor as new' : 'Save doctor'}</button>
      </div>
    </form>
  )
}
