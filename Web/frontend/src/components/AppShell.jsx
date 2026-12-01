export default function AppShell({ section, isForm, owner, profile, onSignOut, children }) {
  return (
    <div className={`app-shell${isForm ? ' app-shell--intake' : ''}`}>
      <aside className="rail">
        <div className="rail-content">
          <span className="lab-name">GD Dental Lab</span>
          <nav aria-label="Main navigation">
            <a href="#dashboard" aria-current={section === 'dashboard' ? 'page' : undefined}>Dashboard</a>
            <a href="#register" aria-current={section === 'register' ? 'page' : undefined}>Register</a>
            <a href="#doctors" aria-current={section === 'doctors' ? 'page' : undefined}>Doctors</a>
            {owner && <a href="#staff" aria-current={section === 'staff' ? 'page' : undefined}>Staff</a>}
          </nav>
          <section className="rail-account" aria-label="Signed-in account">
            <div className="rail-account-identity">
              <span className="rail-account-name" title={profile.display_name}>{profile.display_name}</span>
              {profile.dataset === 'sample' && <span className="metadata">Sample data</span>}
            </div>
            <button type="button" className="rail-sign-out" onClick={onSignOut}>Sign out</button>
          </section>
        </div>
      </aside>
      <main className="workspace">
        {children}
      </main>
    </div>
  )
}
