import { useState } from 'react'
import { Plus } from 'lucide-react'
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
      <div className="page-title-row flex flex-wrap items-center justify-between gap-3">
        <h1>Register</h1>
        <a className="inline-flex min-h-10 w-fit items-center gap-2 rounded-[6px] border border-solid px-3 py-2 font-semibold no-underline narrow:min-h-11 border-transparent bg-action text-rail hover:bg-ink" href="#new-case">
          <Plus className="shrink-0" size={16} aria-hidden="true" />New case
        </a>
      </div>
      <div className="my-6 grid gap-4 narrow:my-4 narrow:gap-3">
        <label className="grid min-w-0 gap-1 font-semibold [&_:is(select,input,textarea)]:w-full [&_:is(select,input,textarea)]:min-w-0 [&_:is(select,input,textarea)]:font-normal w-[min(100%,480px)]">
          <span>Search cases</span>
          <span id="case-search-hint" className="text-[13px]/[18px] font-normal text-muted">GD number, clinic reference or doctor</span>
          <input aria-label="Search cases" type="search" aria-describedby="case-search-hint" value={search}
            onChange={(event) => updateFilter('search', event.target.value)} />
        </label>
        <div className="flex flex-wrap gap-2 narrow:gap-1" role="group" aria-label="Case views">
          {views.map((option) => (
            <button key={option} type="button" className="rounded-full bg-transparent narrow:px-2 narrow:text-[13px] hover:bg-hover aria-pressed:border-muted aria-pressed:bg-selected" aria-pressed={view === option}
              onClick={() => updateFilter('view', option)}>{option}</button>
          ))}
        </div>
        <button type="button" className="hidden narrow:block narrow:justify-self-start" aria-expanded={showFilters} aria-controls="case-filters"
          onClick={() => setShowFilters(!showFilters)}>
          Filters{filterCount > 0 && ` (${filterCount})`}
        </button>
        <div id="case-filters" className={`grid grid-cols-[repeat(4,minmax(0,220px))] gap-3 narrow:grid-cols-[minmax(0,1fr)] ${showFilters ? 'narrow:grid' : 'narrow:hidden'}`}>
          <label className="grid min-w-0 gap-1 font-semibold [&_:is(select,input,textarea)]:w-full [&_:is(select,input,textarea)]:min-w-0 [&_:is(select,input,textarea)]:font-normal">Doctor
            <select value={doctor} onChange={(event) => updateFilter('doctor', event.target.value)}>
              <option value="">All doctors</option>
              {doctors.map(([id, { name, clinic }]) => <option key={id} value={id}>{name} · {clinic}</option>)}
            </select>
          </label>
          <label className="grid min-w-0 gap-1 font-semibold [&_:is(select,input,textarea)]:w-full [&_:is(select,input,textarea)]:min-w-0 [&_:is(select,input,textarea)]:font-normal">Status
            <select value={status} onChange={(event) => updateFilter('status', event.target.value)}>
              <option value="">All statuses</option>
              {statuses.map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
          <label className="grid min-w-0 gap-1 font-semibold [&_:is(select,input,textarea)]:w-full [&_:is(select,input,textarea)]:min-w-0 [&_:is(select,input,textarea)]:font-normal">Work type
            <select value={workType} onChange={(event) => updateFilter('workType', event.target.value)}>
              <option value="">All work types</option>
              {workTypes.map((type) => <option key={type}>{type}</option>)}
            </select>
          </label>
          <label className="grid min-w-0 gap-1 font-semibold [&_:is(select,input,textarea)]:w-full [&_:is(select,input,textarea)]:min-w-0 [&_:is(select,input,textarea)]:font-normal">Due date
            <input type="date" value={due} onChange={(event) => updateFilter('due', event.target.value)} />
          </label>
        </div>
      </div>
      <p className="text-[13px]/[18px] text-muted mx-0 mt-0 mb-2" role="status">{cases.length} {cases.length === 1 ? 'case' : 'cases'}</p>
      {cases.length === 0 ? (
        <div className="max-w-[760px] border-t border-solid border-divider py-6 [&_button]:mt-3">
          <h2>{view === 'Due today' && !query && !filterCount ? 'No open cases due today' : !entries.length && !query && !filterCount ? 'No cases yet' : 'No matches'}</h2>
          {!entries.length && !query && !filterCount ? <a className="inline-flex items-center gap-2" href="#new-case"><Plus className="shrink-0" size={16} aria-hidden="true" />New case</a> :
            <button type="button" onClick={() => setFilters(initialFilters)}>Clear filters</button>}
        </div>
      ) : (
        <CaseList cases={cases} onOpen={onOpen} onCancelCase={onCancelCase} />
      )}
    </>
  )
}

