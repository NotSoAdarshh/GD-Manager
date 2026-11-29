import { useEffect, useRef, useState } from 'react'
import AppShell from './components/AppShell'
import CaseDetail from './components/CaseDetail'
import CaseIntake from './components/CaseIntake'
import DoctorDirectory from './components/DoctorDirectory'
import DoctorForm from './components/DoctorForm'
import DoctorProfile from './components/DoctorProfile'
import Register from './components/Register'
import { sampleCases } from './sampleCases'
import { builtInWorkTypes } from './workTypes'
import { getCaseHistory, getPrimaryCaseStep, nextCaseSteps } from './caseStatus'

const sampleDoctors = [...new Map(sampleCases.map(({ doctor, clinic }) => [
  doctor, { id: doctor, name: doctor, clinic },
])).values()]
const sampleLabDate = '2026-11-29'

function doctorHref(id) {
  return `#doctor/${encodeURIComponent(id)}`
}

export default function App() {
  const [entries, setEntries] = useState(() => sampleCases.map((entry) => ({ ...entry, doctorId: entry.doctor })))
  const [customWorkTypes, setCustomWorkTypes] = useState([])
  const workTypes = [...builtInWorkTypes, ...customWorkTypes]
  const [doctors, setDoctors] = useState(sampleDoctors)
  const [route, setRoute] = useState(() => window.location.hash)
  const caseReturn = useRef(null)
  const doctorReturn = useRef(null)
  const detailTitle = useRef(null)
  const profileTitle = useRef(null)
  const [path, query] = route.split('?')
  const params = new URLSearchParams(query)
  const initialDoctor = doctors.find(({ id, active }) => active !== false && id === params.get('doctor'))
  const addingInline = path === '#new-case/add-doctor'
  const isIntake = path === '#new-case' || addingInline
  const profileDoctor = doctors.find(({ id }) => path === doctorHref(id))
  const editingDoctor = doctors.find(({ id }) => path === `${doctorHref(id)}/edit`)
  const addingDoctor = path === '#doctors/new'
  const caseEntries = entries.map((entry) => {
    const doctor = doctors.find(({ id }) => id === entry.doctorId)
    return doctor ? { ...entry, doctor: doctor.name, clinic: doctor.clinic } : entry
  })
  const selectedCase = caseEntries.find(({ number }) => path === `#case/${number}`)
  const referringProfile = selectedCase && doctors.find(({ id }) => id === params.get('fromDoctor'))
  const returnPath = referringProfile ? doctorHref(referringProfile.id) : '#register'
  const profile = profileDoctor ?? referringProfile
  const isDirectory = path === '#doctors'
  const isRegister = !selectedCase && !isIntake && !profileDoctor && !isDirectory && !addingDoctor && !editingDoctor

  useEffect(() => {
    function handleNavigation() {
      setRoute(window.location.hash)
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
    if (path.startsWith('#case/')) detailTitle.current?.focus()
    if (path.startsWith('#doctor/')) profileTitle.current?.focus()
  }, [path])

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
      section={isDirectory || profile || addingDoctor || editingDoctor ? 'doctors' : 'register'}>
      <section hidden={!isRegister} aria-label="Case register">
        <Register entries={caseEntries} workTypes={workTypes} onOpen={(event) => rememberLink(event, caseReturn, '#register')} />
      </section>
      <section hidden={!isDirectory} aria-label="Doctor directory">
        <DoctorDirectory doctors={doctors} onOpen={(event) => rememberLink(event, doctorReturn, '#doctors')} />
      </section>
      {isIntake && (
        <CaseIntake addingDoctor={addingInline} doctors={doctors.filter(({ active }) => active !== false)}
          initialDoctorId={initialDoctor?.id} receivedDefault={sampleLabDate}
          workTypes={workTypes} onAddWorkType={(type) => setCustomWorkTypes((previous) => [...previous, type])} onAddDoctor={addDoctor} onSave={saveCase} />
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
      {selectedCase && <CaseDetail key={selectedCase.number} entry={selectedCase} detailTitle={detailTitle} backHref={returnPath} onStatusChange={changeCaseStatus} />}
    </AppShell>
  )
}
