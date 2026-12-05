import { useState } from 'react'
import { ArrowLeft, Plus } from 'lucide-react'
import CaseList from './CaseList'

export default function DoctorProfile({ doctor, entries, onOpenCase, titleRef, hidden, onToggleActive, busy }) {
  const [showPast, setShowPast] = useState(false)
  const profileHref = `#doctor/${encodeURIComponent(doctor.id)}`
  const cases = entries.filter(({ doctorId, status }) =>
    doctorId === doctor.id && showPast === (status === 'Delivered' || status === 'Cancelled'),
  ).sort((left, right) => left.due.localeCompare(right.due) || left.number.localeCompare(right.number))

  return (
    <section hidden={hidden} aria-label="Doctor profile">
      <a className="mb-3 inline-flex min-h-11 items-center gap-2" href="#doctors">
        <ArrowLeft className="shrink-0" size={16} aria-hidden="true" />Back to Doctors
      </a>
      <div className="page-title-row flex flex-wrap items-center justify-between gap-3">
        <h1 ref={titleRef} tabIndex={-1}>{doctor.name}</h1>
        {doctor.active !== false && <a className="inline-flex min-h-10 w-fit items-center gap-2 rounded-[6px] border border-solid px-3 py-2 font-semibold no-underline narrow:min-h-11 border-transparent bg-action text-rail hover:bg-ink" href={`#new-case?doctor=${encodeURIComponent(doctor.id)}`}>
          <Plus className="shrink-0" size={16} aria-hidden="true" />New case
        </a>}
      </div>
      <p className="my-3">{doctor.clinic} {doctor.active === false && <span className="inline-block w-fit rounded-full bg-[#353535] px-2 py-0.5 text-[13px]/[18px] whitespace-nowrap text-[#d0d0d0]">Inactive</span>}</p>
      <dl className="my-6 flex flex-wrap gap-x-8 gap-y-4 rounded-[10px] bg-surface p-4 [&_dt]:text-muted [&_dd]:mx-0 [&_dd]:mt-1 [&_dd]:mb-0 [&_a]:wrap-anywhere">
        <div><dt>Phone</dt><dd>{doctor.phone ? <a href={`tel:${doctor.phone}`}>{doctor.phone}</a> : 'No phone on file'}</dd></div>
        <div><dt>Email</dt><dd>{doctor.email ? <a href={`mailto:${doctor.email}`}>{doctor.email}</a> : 'No email on file'}</dd></div>
      </dl>
      <a className="inline-flex min-h-10 w-fit items-center rounded-[6px] border border-solid px-3 py-2 font-semibold no-underline narrow:min-h-11 border-control-border bg-surface hover:bg-hover" href={`${profileHref}/edit`}>Edit doctor</a>
      {onToggleActive && <button type="button" disabled={busy} onClick={onToggleActive}>
        {doctor.active ? 'Deactivate doctor' : 'Reactivate doctor'}
      </button>}
      <div className="my-6 grid gap-4 narrow:my-4 narrow:gap-3">
        <h2>Cases</h2>
        <div className="flex flex-wrap gap-2 narrow:gap-1" role="group" aria-label="Doctor case views">
          <button type="button" className="rounded-full bg-transparent narrow:px-2 narrow:text-[13px] hover:bg-hover aria-pressed:border-muted aria-pressed:bg-selected" aria-pressed={!showPast} onClick={() => setShowPast(false)}>Open cases</button>
          <button type="button" className="rounded-full bg-transparent narrow:px-2 narrow:text-[13px] hover:bg-hover aria-pressed:border-muted aria-pressed:bg-selected" aria-pressed={showPast} onClick={() => setShowPast(true)}>Past cases</button>
        </div>
        <p className="text-[13px]/[18px] text-muted mx-0 mt-0 mb-2" role="status">{cases.length} {cases.length === 1 ? 'case' : 'cases'}</p>
      </div>
      {cases.length ? <CaseList cases={cases} onOpen={onOpenCase} fromDoctor={doctor.id} /> :
        <p>No {showPast ? 'past' : 'open'} cases for this doctor.</p>}
    </section>
  )
}
