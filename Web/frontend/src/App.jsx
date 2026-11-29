import { useEffect, useRef, useState } from 'react'
import AppShell from './components/AppShell'
import CaseDetail from './components/CaseDetail'
import CaseIntake from './components/CaseIntake'
import Dashboard from './components/Dashboard'
import DoctorDirectory from './components/DoctorDirectory'
import DoctorForm from './components/DoctorForm'
import DoctorProfile from './components/DoctorProfile'
import Register from './components/Register'
import { sampleCases } from './sampleCases'
import { describeCaseEdits } from './caseEdits'
import { builtInWorkTypes } from './workTypes'
import { getCaseHistory, getPrimaryCaseStep, nextCaseSteps } from './caseStatus'

const sampleDoctors = [...new Map(sampleCases.map(({ doctor, clinic }) => [
  doctor, { id: doctor, name: doctor, clinic },
])).values()]
const sampleLabDate = '2026-11-29'

const dashboardViews = new Map([
  ['open', 'Open'],
  ['overdue', 'Overdue'],
  ['due-today', 'Due today'],
])

function dashboardRegisterView(hash) {
  const [path, query] = hash.split('?')
  return path === '#register' ? dashboardViews.get(new URLSearchParams(query).get('view')) : undefined
}

function doctorHref(id) {
  return `#doctor/${encodeURIComponent(id)}`
}

export default function App() {
  const [entries, setEntries] = useState(() => sampleCases.map((entry) => ({ ...entry, doctorId: entry.doctor })))
  const [customWorkTypes, setCustomWorkTypes] = useState([])
  const workTypes = [...builtInWorkTypes, ...customWorkTypes]
  const [doctors, setDoctors] = useState(sampleDoctors)
  const [route, setRoute] = useState(() => window.location.hash)
  const [registerRequest, setRegisterRequest] = useState(() => ({
    view: dashboardRegisterView(window.location.hash), revision: 0,
  }))
  const dashboardTitle = useRef(null)
  const caseReturn = useRef(null)
  const doctorReturn = useRef(null)
  const detailTitle = useRef(null)
  const registerSection = useRef(null)
  const [deletedCaseNotice, setDeletedCaseNotice] = useState('')
  const profileTitle = useRef(null)
  const [path, query] = route.split('?')
  const params = new URLSearchParams(query)
  const initialDoctor = doctors.find(({ id, active }) => active !== false && id === params.get('doctor'))
  const intakePath = path.replace(/\/add-doctor$/, '')
  const addingInline = intakePath !== path
  const profileDoctor = doctors.find(({ id }) => path === doctorHref(id))
  const editingDoctor = doctors.find(({ id }) => path === `${doctorHref(id)}/edit`)
  const addingDoctor = path === '#doctors/new'
  const caseEntries = entries.filter(({ deleted }) => !deleted).map((entry) => {
    const doctor = doctors.find(({ id }) => id === entry.doctorId)
    return doctor ? { ...entry, doctor: doctor.name, clinic: doctor.clinic } : entry
  })
  const selectedCase = caseEntries.find(({ number }) => path === `#case/${number}`)
  const editingCase = caseEntries.find(({ number, status }) =>
    intakePath === `#case/${number}/edit` && status !== 'Delivered' && status !== 'Cancelled',
  )
  const isIntake = intakePath === '#new-case' || Boolean(editingCase)
  const editReturnHref = editingCase && params.get('from') !== 'register'
    ? `#case/${editingCase.number}${query ? `?${query}` : ''}`
    : '#register'
  const referringProfile = selectedCase && doctors.find(({ id }) => id === params.get('fromDoctor'))
  const isDashboard = path === '#dashboard'
  const returnPath = params.get('from') === 'dashboard' ? '#dashboard' :
    referringProfile ? doctorHref(referringProfile.id) : '#register'
  const profile = profileDoctor ?? referringProfile
  const isDirectory = path === '#doctors'
  const isRegister = !isDashboard && !selectedCase && !isIntake && !profileDoctor && !isDirectory && !addingDoctor && !editingDoctor

  useEffect(() => {
    function handleNavigation() {
      const hash = window.location.hash
      const view = dashboardRegisterView(hash)
      if (hash.split('?')[0] !== '#register') setDeletedCaseNotice('')
      if (view) setRegisterRequest((previous) => ({ view, revision: previous.revision + 1 }))
      setRoute(hash)
    }
    window.addEventListener('hashchange', handleNavigation)
    return () => window.removeEventListener('hashchange', handleNavigation)
  }, [])

  useEffect(() => {
    const target = [caseReturn, doctorReturn].find((ref) => ref.current?.from === path && ref.current.href !== path)
    if (target) {
      const { href, scroll } = target.current
      const link = [...document.querySelectorAll('main a')].find(
        (candidate) => candidate.hash === href && candidate.getClientRects().length > 0,
      )
      if (link) {
        link.focus({ preventScroll: true })
        window.scrollTo(0, scroll)
        target.current = null
        return
      }
    }
    if (path === '#register' && deletedCaseNotice) registerSection.current?.focus()
    if (path === '#dashboard') dashboardTitle.current?.focus()
    if (path.startsWith('#case/')) detailTitle.current?.focus()
    if (path.startsWith('#doctor/')) profileTitle.current?.focus()
  }, [path, deletedCaseNotice])

  function rememberLink(event, ref, from) {
    if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      ref.current = { href: event.currentTarget.hash, from, scroll: window.scrollY }
    }
  }

  function addDoctor(doctor) {
    setDoctors((previous) => [...previous, doctor])
  }

  function saveDirectoryDoctor(doctor) {
    const saved = doctor.id ? doctor : { ...doctor, id: crypto.randomUUID() }
    setDoctors((previous) => previous.some(({ id }) => id === saved.id) ?
      previous.map((entry) => entry.id === saved.id ? saved : entry) : [...previous, saved])
    window.location.hash = doctorHref(saved.id)
  }

  function saveCase(draft) {
    const nextNumber = Math.max(...entries.map(({ number }) => Number(number.slice(3)))) + 1
    const number = `GD-${String(nextNumber).padStart(6, '0')}`
    const doctor = doctors.find(({ id }) => id === draft.doctorId)
    const urgency = draft.due < sampleLabDate ? 'Overdue' : draft.due === sampleLabDate ? 'Due today' : undefined
    const at = new Date().toISOString()
    setEntries((previous) => [...previous, {
      ...draft, number, doctor: doctor.name, clinic: doctor.clinic, status: 'Received', urgency,
      history: [{ status: 'Received', actor: 'Sample staff', at }],
    }])
    caseReturn.current = null
    window.location.hash = `case/${number}`
  }

  function editCase(draft) {
    const doctor = doctors.find(({ id }) => id === draft.doctorId)
    const at = new Date().toISOString()
    setEntries((previous) => previous.map((entry) => {
      if (entry.number !== editingCase.number || entry.deleted) return entry
      const updated = { ...draft, doctor: doctor.name, clinic: doctor.clinic }
      const currentDoctor = doctors.find(({ id }) => id === entry.doctorId)
      const changes = describeCaseEdits({ ...entry, doctor: currentDoctor?.name ?? entry.doctor, clinic: currentDoctor?.clinic ?? entry.clinic }, updated)
      if (changes.length === 0 && draft.doctorId === entry.doctorId) return entry
      const urgency = draft.due < sampleLabDate ? 'Overdue' : draft.due === sampleLabDate ? 'Due today' : undefined
      const event = { title: 'Case edited', changes, actor: 'Sample staff', at }
      return { ...entry, ...updated, urgency, history: [event, ...getCaseHistory(entry)] }
    }))
    window.location.replace(editReturnHref)
  }

  function deleteCase(number) {
    setEntries((previous) => previous.map((entry) => entry.number === number ? { ...entry, deleted: true } : entry))
    caseReturn.current = null
    setDeletedCaseNotice(`Case ${number} deleted.`)
    window.location.replace('#register')
  }

  function changeCaseStatus(number, expectedStatus, holdReason) {
    const at = new Date().toISOString()
    setEntries((previous) => previous.map((entry) => {
      if (entry.number !== number || entry.status !== expectedStatus) return entry
      const reason = holdReason?.trim()
      const placingHold = holdReason !== undefined
      const status = placingHold
        ? (reason && nextCaseSteps[entry.status] ? 'On hold' : undefined)
        : getPrimaryCaseStep(entry)?.status
      if (!status) return entry
      const event = { status, previousStatus: entry.status, actor: 'Sample staff', at, reason }
      return {
        ...entry,
        status,
        heldFromStatus: placingHold ? entry.status : undefined,
        holdReason: reason,
        urgency: status === 'Delivered' ? undefined : entry.urgency,
        history: [event, ...getCaseHistory(entry)],
      }
    }))
  }

  return (
    <AppShell isForm={isIntake || addingDoctor || Boolean(editingDoctor)}
      section={isDashboard ? 'dashboard' : isDirectory || profile || addingDoctor || editingDoctor ? 'doctors' : 'register'}>
      {isDashboard && <Dashboard entries={caseEntries} titleRef={dashboardTitle}
        onOpenCase={(event) => rememberLink(event, caseReturn, '#dashboard')} />}
      <section ref={registerSection} tabIndex={-1} hidden={!isRegister} aria-label="Case register">
        {deletedCaseNotice && isRegister && <p role="status" className="metadata">{deletedCaseNotice}</p>}
        <Register key={registerRequest.revision} initialView={registerRequest.view} entries={caseEntries} workTypes={workTypes} onDelete={deleteCase} onOpen={(event) => rememberLink(event, caseReturn, '#register')} />
      </section>
      <section hidden={!isDirectory} aria-label="Doctor directory">
        <DoctorDirectory doctors={doctors} onOpen={(event) => rememberLink(event, doctorReturn, '#doctors')} />
      </section>
      {isIntake && (
        <CaseIntake key={editingCase?.number ?? "new-case"} entry={editingCase} backHref={editReturnHref}
          formHref={`${intakePath}${query ? `?${query}` : ""}`} addingDoctor={addingInline} doctors={doctors.filter(({ id, active }) => active !== false || id === editingCase?.doctorId)}
          initialDoctorId={initialDoctor?.id} receivedDefault={sampleLabDate}
          workTypes={workTypes} onAddWorkType={(type) => setCustomWorkTypes((previous) => [...previous, type])} onAddDoctor={addDoctor} onSave={editingCase ? editCase : saveCase} />
      )}
      {profile && (
        <DoctorProfile key={profile.id} doctor={profile} entries={caseEntries} hidden={Boolean(selectedCase)}
          titleRef={profileTitle} onOpenCase={(event) => rememberLink(event, caseReturn, doctorHref(profile.id))} />
      )}
      {(addingDoctor || editingDoctor) && (
        <DoctorForm key={path} doctors={doctors} doctor={editingDoctor} onSave={saveDirectoryDoctor}
          onCancel={() => { window.location.hash = editingDoctor ? doctorHref(editingDoctor.id) : '#doctors' }}
          backLabel={editingDoctor ? 'Back to doctor profile' : 'Back to Doctors'} />
      )}
      {selectedCase && <CaseDetail key={selectedCase.number} entry={selectedCase} detailTitle={detailTitle} backHref={returnPath} editHref={`${path}/edit${query ? `?${query}` : ""}`}
        onDelete={deleteCase} onStatusChange={changeCaseStatus} />}
    </AppShell>
  )
}
