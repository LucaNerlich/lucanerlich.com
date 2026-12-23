import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { nav, pageMap, site } from 'virtual:docs'
import App from './App'
import { normalizePath } from './lib/path'
import Sidebar from './components/Sidebar'
import Topbar from './components/Topbar'

export interface RenderedPage {
  html: string
  title: string
  description: string
}

export interface ChromeFragments {
  topbar: string
  sidebar: string
}

export function getRoutes(): string[] {
  return Object.keys(pageMap).sort((a, b) => {
    if (a === '/') return -1
    if (b === '/') return 1
    return a.localeCompare(b)
  })
}

export function getSite() {
  return site
}

/** Shared SSR chrome (full nav, no per-route active). Emitted once for SSI includes. */
export function renderChrome(): ChromeFragments {
  return {
    topbar: renderToString(
      <Topbar
        siteTitle={site.title}
        scheme="light"
        onOpenSidebar={() => {}}
        onOpenSearch={() => {}}
        onPrefetchSearch={() => {}}
        onToggleScheme={() => {}}
      />,
    ),
    sidebar: renderToString(
      <Sidebar nav={nav} currentRoute="" open={false} onClose={() => {}} />,
    ),
  }
}

export function render(route: string): RenderedPage {
  const pathname = normalizePath(route)
  const page = pageMap[pathname]
  const html = renderToString(
    <StrictMode>
      <App initialPath={pathname} />
    </StrictMode>,
  )

  return {
    html,
    title: page?.title ?? 'Page not found',
    description: page?.description ?? site.description,
  }
}
