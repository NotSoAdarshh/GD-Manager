import { useState } from 'react'
import CaseList from './CaseList'

const views = ['Open', 'Due today', 'Overdue', 'All cases']
const statuses = ['Received', 'In production', 'Ready', 'On hold', 'Delivered', 'Cancelled']
const initialFilters = { search: '', view: 'Open', doctor: '', status: '', workType: '', due: '' }

export default function Register({ entries, workTypes, onOpen, onCancelCase, initialView = 'Open' }) {
  const doctors = [...new Map(entries.map(({ doctorId, doctor, clinic }) =>
    [doctorId, { name: doctor, clinic }],
  ))].sort(([, left], [, right]) => left.name.localeCompare(right.name) || left.clinic.localeCompare(right.clinic))
  const [filters, setFilters] = useState(() => ({ ...initialFilters, view: initialView }))
  const [showFilters, setShowFilters] = useState(false)
  const { search, view, doctor, status, workType, due } = filters
  const query = search.trim().toLowerCase()
  const filterCount = [doctor, status, workType, due].filter(Boolean).length
  const cases = entries
    .filter((entry) => {
      const open = entry.status !== 'Delivered' && entry.status !== 'Cancelled'
      const matchesView = view === 'All cases' || (open && (view === 'Open' || entry.urgency === view))
      const matchesSearch = [entry.number, entry.clinicReference, entry.doctor].some((value) =>
        value.toLowerCase().includes(query),
      )
      return matchesView && matchesSearch && (!doctor || doctor === entry.doctorId) &&
        (!status || status === entry.status) && (!due || due === entry.due) &&
        (!workType || entry.items.some(({ type }) => type === workType))
    })
    .sort((left, right) => left.due.localeCompare(right.due) || left.number.localeCompare(right.number))

  function updateFilter(key, value) {
    setFilters((previous) => ({ ...previous, [key]: value }))
  }

  return (
    <>
      <div className="page-heading"><h1>Register</h1><a className="primary-action" href="#new-case">New case</a></div>
      <div className="toolbar">
        <label className="field search">
          <span>Search cases</span>
          <span id="case-search-hint" className="search-hint">GD number, clinic reference or doctor</span>
          <input aria-label="Search cases" type="search" aria-describedby="case-search-hint" value={search}
            onChange={(event) => updateFilter('search', event.target.value)} />
        </label>
        <div className="quick-filters" role="group" aria-label="Case views">
          {views.map((option) => (
            <button key={option} type="button" className="filter-chip" aria-pressed={view === option}
              onClick={() => updateFilter('view', option)}>{option}</button>
          ))}
        </div>
        <button type="button" className="filter-toggle" aria-expanded={showFilters} aria-controls="case-filters"
          onClick={() => setShowFilters(!showFilters)}>
          Filters{filterCount > 0 && ` (${filterCount})`}
        </button>
        <div id="case-filters" className={`advanced-filters${showFilters ? ' is-open' : ''}`}>
          <label className="field">Doctor
            <select value={doctor} onChange={(event) => updateFilter('doctor', event.target.value)}>
              <option value="">All doctors</option>
              {doctors.map(([id, { name, clinic }]) => <option key={id} value={id}>{name} · {clinic}</option>)}
            </select>
          </label>
          <label className="field">Status
            <select value={status} onChange={(event) => updateFilter('status', event.target.value)}>
              <option value="">All statuses</option>
              {statuses.map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
          <label className="field">Work type
            <select value={workType} onChange={(event) => updateFilter('workType', event.target.value)}>
              <option value="">All work types</option>
              {workTypes.map((type) => <option key={type}>{type}</option>)}
            </select>
          </label>
          <label className="field">Due date
            <input type="date" value={due} onChange={(event) => updateFilter('due', event.target.value)} />
          </label>
        </div>
      </div>
      <p className="result-count" role="status">{cases.length} {cases.length === 1 ? 'case' : 'cases'}</p>
      {cases.length === 0 ? (
        <div className="empty">
          <h2>{view === 'Due today' && !query && !filterCount ? 'No open cases due today' : !entries.length && !query && !filterCount ? 'No cases yet' : 'No matches'}</h2>
          {!entries.length && !query && !filterCount ? <a href="#new-case">New case</a> :
            <button type="button" onClick={() => setFilters(initialFilters)}>Clear filters</button>}
        </div>
      ) : (
        <CaseList cases={cases} onOpen={onOpen} onCancelCase={onCancelCase} />
      )}
    </>
  )
}

