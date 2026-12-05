import { useRef, useState } from 'react'
import { Ban, Pencil, Plus } from 'lucide-react'
import TextField from './TextField'

const rowAction = 'inline-flex size-8 items-center justify-center rounded-[6px] border border-solid border-control-border bg-transparent p-0 text-ink hover:bg-hover narrow:size-11'

export default function DoctorDirectory({ doctors, onOpen, onRemove, busy }) {
  const [query, setQuery] = useState('')
  const [removal, setRemoval] = useState(null)
  const [removalError, setRemovalError] = useState('')
  const removalDialog = useRef(null)
  const search = query.trim().toLowerCase()
  const visible = doctors.filter(({ name, clinic }) =>
    [name, clinic].some((value) => value.toLowerCase().includes(search)),
  ).sort((left, right) => left.name.localeCompare(right.name) || left.clinic.localeCompare(right.clinic))

  async function removeDoctor(event) {
    event.preventDefault()
    if (busy || !removal) return
    setRemovalError('')
    try {
      await onRemove(removal.doctor)
      removalDialog.current.close()
      removal.profileLink.focus()
    } catch (failure) {
      setRemovalError(failure.status === 409 ? 'This doctor changed. Close this dialog and review the updated record before trying again.' : failure.message)
    }
  }

  return (
    <>
      <div className="page-title-row flex flex-wrap items-center justify-between gap-3">
        <h1>Doctors</h1>
        <a className="inline-flex min-h-10 w-fit items-center gap-2 rounded-[6px] border border-solid px-3 py-2 font-semibold no-underline narrow:min-h-11 border-transparent bg-action text-rail hover:bg-ink" href="#doctors/new">
          <Plus className="shrink-0" size={16} aria-hidden="true" />Add doctor
        </a>
      </div>
      <div className="my-6 grid gap-4 narrow:my-4 narrow:gap-3">
        <div className="w-[min(100%,480px)]"><TextField label="Search by doctor or clinic" type="search" value={query} onChange={setQuery} /></div>
      </div>
      <p className="text-[13px]/[18px] text-muted mx-0 mt-0 mb-2" role="status">{visible.length} {visible.length === 1 ? 'doctor' : 'doctors'}</p>
      {visible.length ? (
        <ul className="m-0 list-none p-0 narrow:grid narrow:gap-2" aria-label="Doctors">
          {visible.map((doctor) => {
            const { id, name, clinic, active } = doctor
            const href = `#doctor/${encodeURIComponent(id)}`
            return (
              <li key={id} className="flex items-center gap-2 border-b border-divider pr-3 narrow:flex-col narrow:items-stretch narrow:gap-0 narrow:rounded-[10px] narrow:border-0 narrow:bg-surface narrow:pr-0">
                <a className="flex min-h-11 min-w-0 flex-1 items-center gap-3 px-3 py-3 font-semibold hover:bg-hover narrow:rounded-[10px]" href={href} onClick={onOpen}>
                  <span className="min-w-0 wrap-anywhere">{name}<span className="text-[13px]/[18px] text-muted mt-1 block font-normal">{clinic}</span></span>
                  {active === false && <span className="shrink-0 rounded-full bg-[#353535] px-2 py-0.5 text-[13px]/[18px] text-[#d0d0d0]">Inactive</span>}
                </a>
                <div className="grid w-fit shrink-0 gap-1 py-3 narrow:px-3 narrow:pt-0">
                  <a className={rowAction} href={`${href}/edit`} aria-label={`Edit ${name}`} title="Edit doctor">
                    <Pencil size={16} aria-hidden="true" />
                  </a>
                  {onRemove && active && <button className={rowAction} type="button" disabled={busy} aria-label={`Remove ${name}`} title="Remove doctor" onClick={(event) => {
                    setRemoval({ doctor, profileLink: event.currentTarget.closest('li').querySelector('a') })
                    setRemovalError('')
                    removalDialog.current.showModal()
                  }}>
                    <Ban size={16} aria-hidden="true" />
                  </button>}
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <div className="max-w-[760px] border-t border-solid border-divider py-6 [&_button]:mt-3">
          <h2>{search ? 'No matches' : 'No doctors yet'}</h2>
          {search ? <button type="button" onClick={() => setQuery('')}>Clear search</button> :
            <a className="inline-flex min-h-10 w-fit items-center gap-2 rounded-[6px] border border-solid px-3 py-2 font-semibold no-underline narrow:min-h-11 border-control-border bg-surface hover:bg-hover" href="#doctors/new">
              <Plus className="shrink-0" size={16} aria-hidden="true" />Add doctor
            </a>}
        </div>
      )}
      {onRemove && <dialog ref={removalDialog} className="fixed inset-0 m-auto h-fit w-[calc(100%-32px)] max-w-[400px] rounded-[10px] bg-surface p-6 text-ink backdrop:bg-black/60"
        aria-labelledby="remove-doctor-title" aria-describedby="remove-doctor-description" onCancel={(event) => { if (busy) event.preventDefault() }}>
        <form onSubmit={removeDoctor}>
          <h2 id="remove-doctor-title" className="wrap-anywhere">Remove {removal?.doctor.name}?</h2>
          <p id="remove-doctor-description" className="my-4">This doctor will be unavailable for new cases. Existing cases and history stay accessible, and an owner can reactivate the doctor from their profile.</p>
          {removalError && <p role="alert" className="my-4">{removalError}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" autoFocus disabled={busy} onClick={() => removalDialog.current.close()}>Keep doctor</button>
            <button type="submit" disabled={busy} className="border-transparent bg-action text-rail hover:bg-ink">{busy ? 'Removing…' : 'Remove doctor'}</button>
          </div>
        </form>
      </dialog>}
    </>
  )
}
