import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import './index.css'
import './styles/app.css'
import './styles/markdown.css'
import './css/ifm-bridge.css'
import './css/custom.css'
// Generated from `theme:` in docs/config.yaml; keep last so overrides win.
import 'virtual:docs-theme.css'
import { initUmami } from './umami.ts'
import App from './App.tsx'

initUmami()

const container = document.getElementById('root')

if (!container) {
  throw new Error('Root element not found')
}

const app = (
  <StrictMode>
    <App />
  </StrictMode>
)

if (container.hasChildNodes()) {
  const prerenderedRoute = document.documentElement.dataset.route
  if (prerenderedRoute && normalizePath(prerenderedRoute) !== normalizePath(window.location.pathname)) {
    // The static host served a page for a different route (for example, a 404
    // fallback). Rendering this tree fresh avoids a hydration mismatch.
    container.replaceChildren()
    createRoot(container).render(app)
  } else {
    hydrateRoot(container, app)
  }
} else {
  createRoot(container).render(app)
}

function normalizePath(pathname: string): string {
  if (!pathname || pathname === '/') return '/'
  return pathname.endsWith('/') ? pathname : `${pathname}/`
}
