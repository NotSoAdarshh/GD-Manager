import { useState } from 'react'
import CaseList from './CaseList'

export default function DoctorProfile({ doctor, entries, onOpenCase, titleRef, hidden, onToggleActive, busy }) {
  const [showPast, setShowPast] = useState(false)
  const profileHref = `#doctor/${encodeURIComponent(doctor.id)}`
  const cases = entries.filter(({ doctorId, status }) =>
    doctorId === doctor.id && showPast === (status === 'Delivered' || status === 'Cancelled'),
  ).sort((left, right) => left.due.localeCompare(right.due) || left.number.localeCompare(right.number))

  return (
    <section hidden={hidden} aria-label="Doctor profile">
      <a className="back-link" href="#doctors">Back to Doctors</a>
      <div className="page-heading">
        <h1 ref={titleRef} tabIndex={-1}>{doctor.name}</h1>
        {doctor.active !== false && <a className="primary-action" href={`#new-case?doctor=${encodeURIComponent(doctor.id)}`}>New case</a>}
      </div>
      <p className="detail-doctor">{doctor.clinic} {doctor.active === false && <span className="badge">Inactive</span>}</p>
      <dl className="detail-fields">
        <div><dt>Phone</dt><dd>{doctor.phone ? <a href={`tel:${doctor.phone}`}>{doctor.phone}</a> : 'No phone on file'}</dd></div>
        <div><dt>Email</dt><dd>{doctor.email ? <a href={`mailto:${doctor.email}`}>{doctor.email}</a> : 'No email on file'}</dd></div>
      </dl>
      <a className="secondary-action" href={`${profileHref}/edit`}>Edit doctor</a>
      {onToggleActive && <button type="button" disabled={busy} onClick={onToggleActive}>
        {doctor.active ? 'Deactivate doctor' : 'Reactivate doctor'}
      </button>}
      <div className="toolbar">
        <h2>Cases</h2>
        <div className="quick-filters" role="group" aria-label="Doctor case views">
          <button type="button" className="filter-chip" aria-pressed={!showPast} onClick={() => setShowPast(false)}>Open cases</button>
          <button type="button" className="filter-chip" aria-pressed={showPast} onClick={() => setShowPast(true)}>Past cases</button>
        </div>
        <p className="result-count" role="status">{cases.length} {cases.length === 1 ? 'case' : 'cases'}</p>
      </div>
      {cases.length ? <CaseList cases={cases} onOpen={onOpenCase} fromDoctor={doctor.id} /> :
        <p>No {showPast ? 'past' : 'open'} cases for this doctor.</p>}
    </section>
  )
}
