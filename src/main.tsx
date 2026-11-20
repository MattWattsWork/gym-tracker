import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { captureInstallPrompt } from './pwa'
import { initTheme } from './theme'

initTheme()
captureInstallPrompt()

// Ask the browser not to clear this app's data when the phone is low on space.
navigator.storage
  ?.persisted?.()
  .then((persisted) => persisted || navigator.storage.persist())
  .catch(() => {})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
