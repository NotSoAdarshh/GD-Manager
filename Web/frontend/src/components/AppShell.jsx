import { useRef } from 'react'
import { BookOpenText, createLucideIcon, LayoutGrid, SquareArrowRightExit, UserRoundGroup } from 'lucide-react'
import { usePageMotion } from '../usePageMotion'
import SignOutDialog from './SignOutDialog'

// Lucide 1.87.0 (ISC), https://github.com/lucide-icons/lucide/blob/1.87.0/icons/user-round-stethoscope.svg
const UserRoundStethoscope = createLucideIcon('UserRoundStethoscope', [
  ['path', { d: 'M12 21a2 2.5 0 0 1 4 0', key: 'bell' }],
  ['path', { d: 'M14 13.258V18.5', key: 'tube' }],
  ['path', { d: 'M20 21a8 8 0 0 0-16 0', key: 'shoulders' }],
  ['path', { d: 'M8 14.08V19', key: 'earpiece' }],
  ['circle', { cx: 12, cy: 8, r: 5, key: 'head' }],
])

const navigationLink = 'flex items-center gap-2 rounded-[6px] p-3 no-underline hover:bg-hover aria-[current=page]:bg-selected aria-[current=page]:font-semibold narrow:block narrow:flex-1 narrow:px-1 narrow:text-center'
const sidebarIcon = 'shrink-0 narrow:hidden'

function Navigation({ section, owner, className }) {
  return (
    <nav className={className} aria-label="Main navigation">
      <a className={navigationLink} href="#dashboard" aria-current={section === 'dashboard' ? 'page' : undefined}>
        <LayoutGrid className={sidebarIcon} size={16} aria-hidden="true" />Dashboard
      </a>
      <a className={navigationLink} href="#register" aria-current={section === 'register' ? 'page' : undefined}>
        <BookOpenText className={sidebarIcon} size={16} aria-hidden="true" />Register
      </a>
      <a className={navigationLink} href="#doctors" aria-current={section === 'doctors' ? 'page' : undefined}>
        <UserRoundStethoscope className={sidebarIcon} size={16} aria-hidden="true" />Doctors
      </a>
      {owner && <a className={navigationLink} href="#staff" aria-current={section === 'staff' ? 'page' : undefined}>
        <UserRoundGroup className={sidebarIcon} size={16} aria-hidden="true" />Staff
      </a>}
    </nav>
  )
}

function AccountControls({ profile, onSignOut, showLogo }) {
  return (
    <>
      <div className="flex min-w-0 items-center gap-2">
        {showLogo && <img src="/gd-logo.png" alt="GD Dental Lab" width="28" height="28" className="size-7 shrink-0 object-contain" />}
        <div className="min-w-0">
          <span className="block truncate font-semibold" title={profile.display_name}>{profile.display_name}</span>
          {profile.dataset === 'sample' && <span className="block text-[13px]/[18px] text-muted">Sample data</span>}
        </div>
      </div>
      <button
        type="button"
        className="grid size-10 shrink-0 place-items-center bg-transparent p-0 narrow:size-11"
        aria-label="Sign out"
        aria-haspopup="dialog"
        title="Sign out"
        onClick={onSignOut}
      >
        <SquareArrowRightExit size={18} aria-hidden="true" />
      </button>
    </>
  )
}

export default function AppShell({ section, page = section, isForm, owner, profile, onSignOut, children }) {
  const signOutDialog = useRef(null)
  const contentRef = usePageMotion(page)
  const requestSignOut = () => signOutDialog.current.showModal()

  return (
    <div className="grid min-h-dvh grid-cols-[216px_minmax(0,1fr)] tablet:grid-cols-[160px_minmax(0,1fr)] narrow:flex narrow:flex-col">
      <header className="hidden items-center justify-between gap-3 border-b border-divider bg-rail pt-[calc(8px+var(--safe-top))] pb-2 pl-[max(16px,var(--safe-left))] pr-[max(16px,var(--safe-right))] narrow:flex" aria-label="Signed-in account">
        <AccountControls profile={profile} onSignOut={requestSignOut} showLogo />
      </header>
      <aside className="bg-rail narrow:hidden">
        <div className="sticky top-0 flex min-h-dvh flex-col px-3 pt-[calc(24px+var(--safe-top))] pb-6">
          <span className="mb-3 flex items-center gap-2 border-b border-divider px-3 pb-3 font-bold tablet:px-1">
            <img src="/gd-logo.png" alt="" width="24" height="24" className="size-6 shrink-0 object-contain" />
            GD Dental Lab
          </span>
          <Navigation section={section} owner={owner} className="grid gap-1" />
          <section className="mt-auto flex items-center justify-between gap-2 border-t border-divider px-3 pt-3" aria-label="Signed-in account">
            <AccountControls profile={profile} onSignOut={requestSignOut} />
          </section>
        </div>
      </aside>
      <main ref={contentRef} className={`workspace-content min-w-0 px-8 pt-[calc(24px+var(--safe-top))] pb-8 tablet:px-6 narrow:flex-1 narrow:pt-4 narrow:pl-[max(16px,var(--safe-left))] narrow:pr-[max(16px,var(--safe-right))] ${isForm ? 'narrow:pb-[max(24px,var(--safe-bottom))]' : 'narrow:pb-[calc(80px+var(--safe-bottom))] compact-narrow:pb-6'}`}>
        {children}
      </main>
      {!isForm && (
        <div className="pointer-events-none hidden pb-[calc(12px+var(--safe-bottom))] pl-[max(12px,var(--safe-left))] pr-[max(12px,var(--safe-right))] narrow:fixed narrow:inset-x-0 narrow:bottom-0 narrow:z-[1] narrow:block compact-narrow:static">
          <Navigation
            section={section}
            owner={owner}
            className="pointer-events-auto mx-auto flex max-w-[480px] gap-1 rounded-[12px] border border-divider bg-surface p-1"
          />
          <div aria-hidden="true" className="pointer-events-auto absolute inset-x-0 bottom-0 h-[calc(12px+var(--safe-bottom))] touch-none compact-narrow:hidden" />
        </div>
      )}
      <SignOutDialog dialogRef={signOutDialog} onSignOut={onSignOut} />
    </div>
  )
}
