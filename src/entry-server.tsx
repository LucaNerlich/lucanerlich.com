import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { pageMap, site } from 'virtual:docs'
import App from './App'

export interface RenderedPage {
  html: string
  title: string
  description: string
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

export function render(route: string): RenderedPage {
  const pathname = route.endsWith('/') ? route : `${route}/`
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
