import { useEffect, useRef, useState } from 'react'

import TextField from './TextField'

const blankDoctor = { name: '', clinic: '', phone: '', email: '' }

export default function DoctorForm({ doctors, doctor, onSave, onCancel, backLabel }) {
  const [draft, setDraft] = useState(() => ({ ...blankDoctor, ...doctor }))
  const nameInput = useRef(null)
  useEffect(() => { nameInput.current.focus() }, [])
  const name = draft.name.trim()
  const clinic = draft.clinic.trim()
  const matches = name && clinic ? doctors.filter((candidate) => candidate.id !== doctor?.id).filter((doctor) =>
    doctor.clinic.toLowerCase() === clinic.toLowerCase() &&
    (doctor.name.toLowerCase().includes(name.toLowerCase()) || name.toLowerCase().includes(doctor.name.toLowerCase())),
  ) : []

  function saveDoctor(event) {
    event.preventDefault()
    if (!event.currentTarget.reportValidity()) return
    onSave({ ...doctor, name, clinic, phone: draft.phone.trim(), email: draft.email.trim() })
  }

  return (
    <form className="intake" onSubmit={saveDoctor}>
      <button type="button" className="back-link" onClick={onCancel}>{backLabel}</button>
      <h1>{doctor ? 'Edit doctor' : 'Add doctor'}</h1>
      <div className="intake-group">
        <TextField label="Doctor name" ref={nameInput} required pattern=".*\S.*" value={draft.name}
          onChange={(name) => setDraft({ ...draft, name })} />
        <TextField label="Clinic" required pattern=".*\S.*" value={draft.clinic}
          onChange={(clinic) => setDraft({ ...draft, clinic })} />
        <TextField label="Phone (optional)" type="tel" value={draft.phone} onChange={(phone) => setDraft({ ...draft, phone })} />
        <TextField label="Email (optional)" type="email" value={draft.email} onChange={(email) => setDraft({ ...draft, email })} />
        {matches.length > 0 && (
          <div className="sample-banner">
            <p>Similar doctors at this clinic</p>
            {matches.map((match) => doctor ? <span className="metadata" key={match.id}>{match.name} · {match.clinic}</span> : <button key={match.id} type="button" onClick={() => onSave(match)}>{match.name} · {match.clinic}</button>)}
          </div>
        )}
      </div>
      <div className="intake-actions">
        <button type="submit" className="primary-action">{!doctor && matches.length ? 'Save doctor as new' : 'Save doctor'}</button>
      </div>
    </form>
  )
}
