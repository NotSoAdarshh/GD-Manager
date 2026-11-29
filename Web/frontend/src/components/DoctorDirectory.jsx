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
      <div className="page-heading"><h1>Doctors</h1><a className="primary-action" href="#doctors/new">Add doctor</a></div>
      <div className="toolbar">
        <div className="search"><TextField label="Search by doctor or clinic" type="search" value={query} onChange={setQuery} /></div>
      </div>
      <p className="result-count" role="status">{visible.length} {visible.length === 1 ? 'doctor' : 'doctors'}</p>
      {visible.length ? (
        <ul className="doctor-list" aria-label="Doctors">
          {visible.map(({ id, name, clinic, active }) => (
            <li key={id}>
              <a className="doctor-link" href={`#doctor/${encodeURIComponent(id)}`} onClick={onOpen}>
                <span>{name}<span className="metadata">{clinic}</span></span>
                {active === false && <span className="badge">Inactive</span>}
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <div className="empty">
          <h2>{search ? 'No matches' : 'No doctors yet'}</h2>
          {search ? <button type="button" onClick={() => setQuery('')}>Clear search</button> :
            <a className="secondary-action" href="#doctors/new">Add doctor</a>}
        </div>
      )}
    </>
  )
}
