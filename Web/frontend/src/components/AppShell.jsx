export default function AppShell({ section, isForm, owner, children }) {
  return (
    <div className={`app-shell${isForm ? ' app-shell--intake' : ''}`}>
      <aside className="rail">
         <span className="lab-name">GD Dental Lab</span>
        <nav aria-label="Main navigation">
          <a href="#dashboard" aria-current={section === 'dashboard' ? 'page' : undefined}>Dashboard</a>
          <a href="#register" aria-current={section === 'register' ? 'page' : undefined}>Register</a>
          <a href="#doctors" aria-current={section === 'doctors' ? 'page' : undefined}>Doctors</a>
          {owner && <a href="#staff" aria-current={section === 'staff' ? 'page' : undefined}>Staff</a>}
        </nav>
      </aside>
      <main className="workspace">
        {children}
      </main>
    </div>
  )
}
