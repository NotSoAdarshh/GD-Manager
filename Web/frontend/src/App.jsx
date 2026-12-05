import { useCallback, useEffect, useRef, useState } from 'react'
import AppShell from './components/AppShell'
import { clearCaseReminders, syncCaseReminders } from './caseReminders'
import CaseDetail from './components/CaseDetail'
import CaseIntake from './components/CaseIntake'
import Dashboard from './components/Dashboard'
import DoctorDirectory from './components/DoctorDirectory'
import DoctorForm from './components/DoctorForm'
import DoctorProfile from './components/DoctorProfile'
import Register from './components/Register'
import { builtInWorkTypes } from './workTypes'
import { caseInput, doctorInput, loadCase, loadLab, loadRegisterEntry, mapDoctor, mapInsertedCase, rpc } from './labData'
import { client } from './supabase'
import Staff from './components/Staff'

const emptyLab = { entries: [], doctors: [], clock: null }
const primaryActions = {
  Received: 'start_production', 'In production': 'mark_ready', Ready: 'deliver', 'On hold': 'resume',
}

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

export default function App({ profile }) {
  const [{ entries: caseEntries, doctors, clock }, setLab] = useState(emptyLab)
  const [customWorkTypes, setCustomWorkTypes] = useState([])
  const workTypes = [...new Set([...builtInWorkTypes, ...caseEntries.flatMap(({ items }) => items.map(({ type }) => type)), ...customWorkTypes])]
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [detailError, setDetailError] = useState('')
  const [detail, setDetail] = useState(null)
  const [busy, setBusy] = useState(false)
  const activeAction = useRef(false)
  const loadVersion = useRef(0)
  const closingChangesChannel = useRef(Promise.resolve())
  const pending = useRef(new Map())
  const owner = profile.role === 'owner'
  const [route, setRoute] = useState(() => window.location.hash)
  const [registerRequest, setRegisterRequest] = useState(() => ({
    view: dashboardRegisterView(window.location.hash), revision: 0,
  }))
  const dashboardTitle = useRef(null)
  const caseReturn = useRef(null)
  const doctorReturn = useRef(null)
  const detailTitle = useRef(null)
  const profileTitle = useRef(null)
  const [path, query] = route.split('?')
  const params = new URLSearchParams(query)
  const initialDoctor = doctors.find(({ id, active }) => active !== false && id === params.get('doctor'))
  const intakePath = path.replace(/\/add-doctor$/, '')
  const addingInline = intakePath !== path
  const profileDoctor = doctors.find(({ id }) => path === doctorHref(id))
  const editingDoctor = doctors.find(({ id }) => path === `${doctorHref(id)}/edit`)
  const addingDoctor = path === '#doctors/new'
  const caseNumber = /^#case\/(GD-\d+)(?:\/edit)?$/.exec(intakePath)?.[1] ?? params.get('remake')
  const summary = caseEntries.find(({ number }) => number === caseNumber)
  const currentCase = summary && detail?.id === summary.id ? { ...summary, ...detail.fields } : null
  const selectedCase = path === `#case/${caseNumber}` ? currentCase : null
  const editingCase = intakePath === `#case/${caseNumber}/edit` ? currentCase : null
  const original = intakePath === '#new-case' && params.has('remake') ? currentCase : null
  const isIntake = intakePath === '#new-case' && (!params.has('remake') || Boolean(original)) || Boolean(editingCase)
  const editReturnHref = editingCase && params.get('from') !== 'register'
    ? `#case/${editingCase.number}${query ? `?${query}` : ''}`
    : '#register'
  const referringProfile = selectedCase && doctors.find(({ id }) => id === params.get('fromDoctor'))
  const isDashboard = path === '#dashboard'
  const returnPath = params.get('from') === 'dashboard' ? '#dashboard' :
    referringProfile ? doctorHref(referringProfile.id) : '#register'
  const linkedDoctor = profileDoctor ?? referringProfile
  const isDirectory = path === '#doctors'
  const isStaff = owner && path === '#staff'
  const isRegister = path === '' || path === '#register'
  const caseId = summary?.id
  const caseVersion = summary?.version

  const refresh = useCallback(async () => {
    const request = ++loadVersion.current
    try {
      const data = await loadLab()
      if (request !== loadVersion.current) return
      setLab(data)
      setLoadError('')
    } catch (failure) {
      if (request !== loadVersion.current) return
      const denied = [401, 403].includes(failure.status) || failure.code === 'PT403'
      if (denied) {
        setLab(emptyLab)
        setDetail(null)
        void clearCaseReminders()
      }
      setLoadError(denied ? failure.message : 'Lab records could not be loaded. Check your connection and try again.')
    }
  }, [])

  useEffect(() => {
    if (clock) void syncCaseReminders(caseEntries, clock)
  }, [caseEntries, clock])

  useEffect(() => {
    function onVisible() {
      if (document.visibilityState === 'visible') refresh()
    }
    const initial = setTimeout(refresh)
    window.addEventListener('focus', refresh)
    window.addEventListener('online', refresh)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearTimeout(initial)
      loadVersion.current += 1
      window.removeEventListener('focus', refresh)
      window.removeEventListener('online', refresh)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [refresh])

  useEffect(() => {
    let pendingRefresh
    let fallbackRefresh
    let active = true
    function reconcile() {
      if (active && pendingRefresh === undefined) {
        pendingRefresh = setTimeout(() => {
          pendingRefresh = undefined
          refresh()
        }, 40)
      }
    }

    const filter = `dataset=eq.${profile.dataset}`
    const channel = client.channel(`lab-inserts:${crypto.randomUUID()}`)
    channel.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'doctors', filter }, ({ new: doctor }) => {
      if (!active) return
      setLab((previous) => !previous.clock || previous.doctors.some(({ id }) => id === doctor.id) ? previous : {
        ...previous,
        doctors: [...previous.doctors, mapDoctor(doctor)].sort((left, right) => left.name.localeCompare(right.name)),
      })
      reconcile()
    })
    channel.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'cases', filter }, ({ new: row }) => {
      if (!active) return
      const { id } = row
      setLab((previous) => !previous.clock || previous.entries.some((entry) => entry.id === id) ? previous : {
        ...previous,
        entries: [...previous.entries, mapInsertedCase({
          ...row, doctor: previous.doctors.find((doctor) => doctor.id === row.doctor_id),
        }, previous.clock.today)],
      })
      loadRegisterEntry(id).then((row) => {
        if (!active) return
        setLab((previous) => !previous.clock ? previous : {
          ...previous,
          entries: previous.entries.some((entry) => entry.id === id)
            ? previous.entries.map((entry) => entry.id === id && entry.workPending
              ? mapInsertedCase(row, previous.clock.today) : entry)
            : [...previous.entries, mapInsertedCase(row, previous.clock.today)],
        })
      }).catch(() => {}).finally(reconcile)
    })
    channel.subscribe((status) => {
      // Refresh after subscribing or reconnecting to catch inserts missed while disconnected.
      if (status === 'SUBSCRIBED') reconcile()
    })

    let changes
    closingChangesChannel.current.then(() => {
      if (!active) return
      fallbackRefresh = setInterval(reconcile, 5000)
      changes = client.channel(`lab-changes:${profile.dataset}`, { config: { private: true } })
      changes.on('broadcast', { event: 'changed' }, reconcile).subscribe((status) => {
        if (!active) return
        if (status === 'SUBSCRIBED') {
          clearInterval(fallbackRefresh)
          fallbackRefresh = undefined
          reconcile()
        } else if (fallbackRefresh === undefined) {
          fallbackRefresh = setInterval(reconcile, 5000)
        }
      })
    })

    return () => {
      active = false
      clearTimeout(pendingRefresh)
      clearInterval(fallbackRefresh)
      void client.removeChannel(channel)
      if (changes) closingChangesChannel.current = client.removeChannel(changes)
    }
  }, [profile.dataset, refresh])

  useEffect(() => {
    if (!caseId) return
    let current = true
    loadCase(caseId, doctors).then((fields) => {
      if (!current) return
      setDetail({ id: caseId, fields })
      setDetailError('')
    }).catch(() => {
      if (current) setDetailError('Could not load the complete case. Refresh and try again.')
    })
    return () => { current = false }
  }, [caseId, caseVersion, doctors])

  useEffect(() => {
    function handleNavigation() {
      const hash = window.location.hash
      const view = dashboardRegisterView(hash)
      setActionError('')
      setDetailError('')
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
    if (path === '#dashboard') dashboardTitle.current?.focus()
    if (path.startsWith('#case/')) detailTitle.current?.focus()
    if (path.startsWith('#doctor/')) profileTitle.current?.focus()
  }, [path, selectedCase?.id])

  function rememberLink(event, ref, from) {
    if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      ref.current = { href: event.currentTarget.hash, from, scroll: window.scrollY }
    }
  }

  async function mutate(operation, payload) {
    if (activeAction.current) throw new Error('Wait for the previous save to finish.')
    activeAction.current = true
    setBusy(true)
    const fingerprint = JSON.stringify([operation, payload])
    const requestId = pending.current.get(fingerprint) ?? crypto.randomUUID()
    pending.current.set(fingerprint, requestId)
    try {
      const receipt = await rpc(operation, { ...payload, p_request_id: requestId })
      pending.current.delete(fingerprint)
      await refresh()
      return receipt
    } catch (failure) {
      if (failure.status >= 400 && failure.status < 500) pending.current.delete(fingerprint)
      if (failure.status === 409) await refresh()
      throw failure
    } finally {
      activeAction.current = false
      setBusy(false)
    }
  }

  async function addDoctor(doctor) {
    if (doctor.id) return doctor
    return mutate('save_doctor', doctorInput(doctor, false))
  }

  async function saveDirectoryDoctor(doctor) {
    const saved = editingDoctor
      ? await mutate('save_doctor', doctorInput(doctor, true))
      : await addDoctor(doctor)
    window.location.hash = doctorHref(saved.id)
  }

  function setDoctorActive(doctor, active) {
    return mutate('set_doctor_active', { p_doctor_id: doctor.id, p_expected_version: doctor.version, p_active: active })
  }

  async function saveCase(draft) {
    const target = editingCase && { ...editingCase, version: draft.expectedVersion }
    const remake = original && { ...original, version: draft.expectedVersion }
    const receipt = await mutate('save_case', caseInput(draft, target, remake))
    if (target) window.location.replace(editReturnHref)
    else {
      caseReturn.current = null
      window.location.hash = `case/${receipt.gd_number}`
    }
  }

  function transition(entry, action, reason) {
    return mutate('transition_case', {
      p_case_id: entry.id, p_expected_version: entry.version, p_action: action, p_reason: reason,
    })
  }

  function changeCaseStatus(entry, reason) {
    return transition(entry, reason === undefined ? primaryActions[entry.status] : 'hold', reason)
  }

  async function signOut() {
    const { error } = await client.auth.signOut({ scope: 'local' })
    if (error) setActionError('Could not sign out. Check your connection and try again.')
    else {
      await clearCaseReminders()
      window.location.replace('/login')
    }
  }

  return (
    <AppShell page={path || '#register'} isForm={isIntake || addingDoctor || Boolean(editingDoctor)} owner={owner} profile={profile} onSignOut={signOut}
      section={isStaff ? 'staff' : isDashboard ? 'dashboard' : isDirectory || profileDoctor || addingDoctor || editingDoctor ? 'doctors' : 'register'}>
      {loadError && <p role="alert">{loadError}</p>}
      {actionError && <p role="alert">{actionError}</p>}
      {detailError && caseId && <p role="alert">{detailError}</p>}
      {!clock ? <p role="status">{loadError ? 'Lab records unavailable.' : 'Loading lab records…'}</p> : <>
      {!isRegister && !isDashboard && !isDirectory && !isStaff && !isIntake && !addingDoctor &&
        !editingDoctor && !profileDoctor && !selectedCase && <p role="status">{caseId && !currentCase ? 'Loading case…' : 'This page or record is unavailable.'}</p>}
      {isStaff && <Staff profile={profile} clock={clock} onMutate={mutate} />}

      {isDashboard && <Dashboard entries={caseEntries} titleRef={dashboardTitle}
        onOpenCase={(event) => rememberLink(event, caseReturn, '#dashboard')} />}
      <section tabIndex={-1} hidden={!isRegister} aria-label="Case register">
        <Register key={registerRequest.revision} initialView={registerRequest.view} entries={caseEntries} workTypes={workTypes} onCancelCase={(entry, reason) => transition(entry, 'cancel', reason)} onOpen={(event) => rememberLink(event, caseReturn, '#register')} />
      </section>
      <section hidden={!isDirectory} aria-label="Doctor directory">
        <DoctorDirectory doctors={doctors} onOpen={(event) => rememberLink(event, doctorReturn, '#doctors')}
          onRemove={owner ? (doctor) => setDoctorActive(doctor, false) : undefined} busy={busy} />
      </section>
      {isIntake && (
        <CaseIntake key={editingCase?.number ?? "new-case"} entry={editingCase} original={original} backHref={editReturnHref}
          formHref={`${intakePath}${query ? `?${query}` : ""}`} addingDoctor={addingInline} doctors={doctors.filter(({ id, active }) => active !== false || id === (original ?? editingCase)?.doctorId)}
          initialDoctorId={initialDoctor?.id} receivedDefault={clock.today}
          workTypes={workTypes} onAddWorkType={(type) => setCustomWorkTypes((previous) => [...previous, type])} onAddDoctor={addDoctor} onSave={saveCase} />
      )}
      {linkedDoctor && (
        <DoctorProfile key={linkedDoctor.id} doctor={linkedDoctor} entries={caseEntries} hidden={Boolean(selectedCase)}
          titleRef={profileTitle} onToggleActive={owner && profileDoctor ? async () => {
            setActionError('')
            try {
              await setDoctorActive(profileDoctor, !profileDoctor.active)
            } catch (failure) { setActionError(failure.message) }
          } : undefined} busy={busy} onOpenCase={(event) => rememberLink(event, caseReturn, doctorHref(linkedDoctor.id))} />
      )}
      {(addingDoctor || editingDoctor) && (
        <DoctorForm key={path} doctors={doctors} doctor={editingDoctor} onSave={saveDirectoryDoctor}
          onCancel={() => { window.location.hash = editingDoctor ? doctorHref(editingDoctor.id) : '#doctors' }}
          backLabel={editingDoctor ? 'Back to doctor profile' : 'Back to Doctors'} />
      )}
      {selectedCase && <CaseDetail key={selectedCase.number} entry={selectedCase} detailTitle={detailTitle} backHref={returnPath} editHref={`${path}/edit${query ? `?${query}` : ""}`}
        onCancelCase={(entry, reason) => transition(entry, 'cancel', reason)} onStatusChange={changeCaseStatus} onTransition={transition} timezone={clock.timezone} owner={owner} busy={busy}
        related={caseEntries.filter((entry) => entry.originalId === selectedCase.id || entry.id === selectedCase.originalId)}
        onNote={(entry, note) => mutate('add_case_note', { p_case_id: entry.id, p_note: note })} />}
      </>}

    </AppShell>
  )
}
