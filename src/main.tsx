import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'
import { initInstallPrompt } from './lib/install'
import { initLock } from './stores/lock'
import { initNavigation } from './stores/nav'

initNavigation()
initInstallPrompt()
void initLock()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
