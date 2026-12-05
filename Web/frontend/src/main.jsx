import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import LabAccess from './LabAccess.jsx'
import Auth from './Auth.jsx'

const path = window.location.pathname.replace(/\/$/, '')
const authPages = new Map([
  ['/login', 'login'],
  ['/signup', 'signup'],
  ['/auth/invite', 'invite'],
  ['/auth/recovery', 'recovery'],
])
const authPage = authPages.get(path)

window.addEventListener('gd-android-back', (event) => {
  const dialog = [...document.querySelectorAll('dialog[open]')].at(-1)
  if (!dialog) return
  event.preventDefault()
  if (dialog.requestClose) dialog.requestClose()
  else if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close()
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {authPage ? <Auth page={authPage} /> : <LabAccess />}
  </StrictMode>,
)
