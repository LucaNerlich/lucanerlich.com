import type { DocsPage } from './content'

const htmlByRoute = new Map<string, string>()

export function resolvePageHtml(page: DocsPage): string {
  if (page.html) {
    htmlByRoute.set(page.route, page.html)
    return page.html
  }

  const cached = htmlByRoute.get(page.route)
  if (cached !== undefined) return cached

  if (typeof document !== 'undefined') {
    const current = normalizePath(window.location.pathname)
    if (current === page.route) {
      const node = document.querySelector('#main-content .doc-content')
      if (node) {
        const html = node.innerHTML
        htmlByRoute.set(page.route, html)
        return html
      }
    }
  }

  return ''
}

export async function ensurePageHtml(route: string): Promise<string> {
  const cached = htmlByRoute.get(route)
  if (cached !== undefined) return cached

  if (typeof document !== 'undefined') {
    const current = normalizePath(window.location.pathname)
    if (current === route) {
      const local = resolvePageHtml({
        route,
        title: '',
        description: '',
        html: '',
        headings: [],
        breadcrumb: [],
        source: '',
        hidden: false,
      })
      if (local) return local
    }
  }

  const response = await fetch(route)
  if (!response.ok) {
    throw new Error(`Failed to load page (${response.status})`)
  }

  const text = await response.text()
  const doc = new DOMParser().parseFromString(text, 'text/html')
  const node = doc.querySelector('#main-content .doc-content')
  const html = node?.innerHTML ?? ''
  htmlByRoute.set(route, html)
  return html
}

function normalizePath(pathname: string): string {
  if (!pathname || pathname === '/') return '/'
  return pathname.endsWith('/') ? pathname : `${pathname}/`
}
