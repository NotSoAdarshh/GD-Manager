import { useState } from 'react'
import TextField from './TextField'

export default function DoctorDirectory({ doctors, onOpen }) {
  const [query, setQuery] = useState('')
  const search = query.trim().toLowerCase()
  const visible = doctors.filter(({ name, clinic }) =>
    [name, clinic].some((value) => value.toLowerCase().includes(search)),
  ).sort((left, right) => left.name.localeCompare(right.name) || left.clinic.localeCompare(right.clinic))

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3"><h1>Doctors</h1><a className="inline-flex min-h-10 w-fit items-center rounded-[6px] border border-solid px-3 py-2 font-semibold no-underline narrow:min-h-11 border-transparent bg-action text-rail hover:bg-ink" href="#doctors/new">Add doctor</a></div>
      <div className="my-6 grid gap-4 narrow:my-4 narrow:gap-3">
        <div className="w-[min(100%,480px)]"><TextField label="Search by doctor or clinic" type="search" value={query} onChange={setQuery} /></div>
      </div>
      <p className="text-[13px]/[18px] text-muted mx-0 mt-0 mb-2" role="status">{visible.length} {visible.length === 1 ? 'doctor' : 'doctors'}</p>
      {visible.length ? (
        <ul className="m-0 list-none p-0 narrow:grid narrow:gap-2 [&_li]:border-b [&_li]:border-solid [&_li]:border-divider [&_li]:narrow:border-0" aria-label="Doctors">
          {visible.map(({ id, name, clinic, active }) => (
            <li key={id}>
              <a className="flex min-h-11 items-center justify-between gap-3 px-3 py-3 font-semibold hover:bg-hover narrow:rounded-[10px] narrow:bg-surface" href={`#doctor/${encodeURIComponent(id)}`} onClick={onOpen}>
                <span>{name}<span className="text-[13px]/[18px] text-muted mt-1 block font-normal">{clinic}</span></span>
                {active === false && <span className="inline-block w-fit rounded-full bg-[#353535] px-2 py-0.5 text-[13px]/[18px] whitespace-nowrap text-[#d0d0d0]">Inactive</span>}
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <div className="max-w-[760px] border-t border-solid border-divider py-6 [&_button]:mt-3">
          <h2>{search ? 'No matches' : 'No doctors yet'}</h2>
          {search ? <button type="button" onClick={() => setQuery('')}>Clear search</button> :
            <a className="inline-flex min-h-10 w-fit items-center rounded-[6px] border border-solid px-3 py-2 font-semibold no-underline narrow:min-h-11 border-control-border bg-surface hover:bg-hover" href="#doctors/new">Add doctor</a>}
        </div>
      )}
    </>
  )
}
