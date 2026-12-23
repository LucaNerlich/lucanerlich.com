import type { DocsPage } from './content'
import { normalizePath } from './path'

const htmlByRoute = new Map<string, string>()
const initialRoute =
  typeof document !== 'undefined'
    ? normalizePath(document.documentElement.dataset.route ?? window.location.pathname)
    : null

export function resolvePageHtml(page: DocsPage): string {
  if (page.html) {
    htmlByRoute.set(page.route, page.html)
    return page.html
  }

  const cached = htmlByRoute.get(page.route)
  if (cached !== undefined) return cached

  if (
    typeof document !== 'undefined' &&
    page.route === initialRoute &&
    normalizePath(window.location.pathname) === page.route
  ) {
    const node = document.querySelector('#main-content .doc-content')
    if (node) {
      const html = node.innerHTML
      htmlByRoute.set(page.route, html)
      return html
    }
  }

  return ''
}

export async function ensurePageHtml(route: string): Promise<string> {
  const cached = htmlByRoute.get(route)
  if (cached !== undefined) return cached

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
