/** Paths served from dist/ for nginx SSI (and vite preview expansion). */
export const CHROME_TOPBAR_PATH = '/assets/chrome/topbar.html'
export const CHROME_SIDEBAR_PATH = '/assets/chrome/sidebar.html'

export const CHROME_TOPBAR_INCLUDE = `<!--#include virtual="${CHROME_TOPBAR_PATH}" -->`
export const CHROME_SIDEBAR_INCLUDE = `<!--#include virtual="${CHROME_SIDEBAR_PATH}" -->`

/**
 * Replace exact shared chrome markup with SSI include directives.
 * Throws if the page body does not contain the shared fragments (hydrate/SSR drift).
 */
export function replaceChromeWithIncludes(body: string, chrome: { topbar: string; sidebar: string }): string {
  if (!body.includes(chrome.topbar)) {
    throw new Error('Prerender body is missing shared topbar chrome; cannot emit SSI include')
  }
  if (!body.includes(chrome.sidebar)) {
    throw new Error('Prerender body is missing shared sidebar chrome; cannot emit SSI include')
  }

  return body
    .replaceAll(chrome.topbar, CHROME_TOPBAR_INCLUDE)
    .replaceAll(chrome.sidebar, CHROME_SIDEBAR_INCLUDE)
}

/** Expand nginx-style `<!--#include virtual="..." -->` using a file reader. */
export async function expandSsiIncludes(html: string, readVirtual: (virtual: string) => Promise<string>): Promise<string> {
  const pattern = /<!--#include\s+virtual="([^"]+)"\s*-->/g
  let result = html
  let guard = 0

  while (pattern.test(result)) {
    pattern.lastIndex = 0
    guard += 1
    if (guard > 20) {
      throw new Error('SSI include expansion exceeded depth limit')
    }

    const parts: string[] = []
    let lastIndex = 0
    for (const match of result.matchAll(pattern)) {
      const virtual = match[1]
      const start = match.index ?? 0
      parts.push(result.slice(lastIndex, start))
      parts.push(await readVirtual(virtual))
      lastIndex = start + match[0].length
    }
    parts.push(result.slice(lastIndex))
    result = parts.join('')
    pattern.lastIndex = 0
  }

  return result
}
