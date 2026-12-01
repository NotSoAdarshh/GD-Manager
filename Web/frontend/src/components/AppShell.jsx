const navigationLink = 'block rounded-[6px] p-3 no-underline hover:bg-hover aria-[current=page]:bg-selected aria-[current=page]:font-semibold narrow:flex-1 narrow:px-2 narrow:text-center'

export default function AppShell({ section, isForm, owner, profile, onSignOut, children }) {
  return (
    <div className="grid min-h-dvh grid-cols-[216px_minmax(0,1fr)] tablet:grid-cols-[160px_minmax(0,1fr)] narrow:flex narrow:flex-col">
      <aside className={`bg-rail narrow:inset-x-0 narrow:bottom-0 narrow:z-[1] narrow:order-1 narrow:border-0 narrow:border-t narrow:border-solid narrow:border-divider compact-narrow:static ${isForm ? 'narrow:static' : 'narrow:fixed'}`}>
        <div className="sticky top-0 flex min-h-dvh flex-col px-3 pt-[calc(24px+var(--safe-top))] pb-6 narrow:static narrow:min-h-0 narrow:pt-1 narrow:pb-[calc(4px+var(--safe-bottom))] narrow:pl-[max(16px,var(--safe-left))] narrow:pr-[max(16px,var(--safe-right))]">
          <span className="mx-3 mb-6 block font-bold narrow:hidden">GD Dental Lab</span>
          <nav className={`grid gap-1 narrow:w-full narrow:flex-wrap ${isForm ? 'narrow:hidden' : 'narrow:flex'}`} aria-label="Main navigation">
            <a className={navigationLink} href="#dashboard" aria-current={section === 'dashboard' ? 'page' : undefined}>Dashboard</a>
            <a className={navigationLink} href="#register" aria-current={section === 'register' ? 'page' : undefined}>Register</a>
            <a className={navigationLink} href="#doctors" aria-current={section === 'doctors' ? 'page' : undefined}>Doctors</a>
            {owner && <a className={navigationLink} href="#staff" aria-current={section === 'staff' ? 'page' : undefined}>Staff</a>}
          </nav>
          <section className={`mt-auto flex flex-col gap-2 border-t border-solid border-divider px-3 pt-3 narrow:flex-row narrow:items-center narrow:justify-between narrow:px-0 ${isForm ? 'narrow:mt-0 narrow:border-t-0 narrow:pt-0' : 'narrow:mt-1 narrow:pt-1'}`} aria-label="Signed-in account">
            <div className="min-w-0">
              <span className="block truncate font-semibold" title={profile.display_name}>{profile.display_name}</span>
              {profile.dataset === 'sample' && <span className="text-[13px]/[18px] text-muted mt-0 block">Sample data</span>}
            </div>
            <button type="button" className="w-fit shrink-0 bg-transparent whitespace-nowrap" onClick={onSignOut}>Sign out</button>
          </section>
        </div>
      </aside>
      <main className={`min-w-0 px-8 pt-[calc(24px+var(--safe-top))] pb-8 tablet:px-6 narrow:flex-1 narrow:pt-[calc(16px+var(--safe-top))] narrow:pl-[max(16px,var(--safe-left))] narrow:pr-[max(16px,var(--safe-right))] ${isForm ? 'narrow:pb-[max(24px,var(--safe-bottom))]' : 'narrow:pb-[calc(120px+var(--safe-bottom))] compact-narrow:pb-6'}`}>
        {children}
      </main>
    </div>
  )
}
