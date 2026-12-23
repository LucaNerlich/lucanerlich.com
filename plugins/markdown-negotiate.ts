import { promises as fs } from 'node:fs'
import path from 'node:path'
import type { Connect } from 'vite'
import { isInsideDir } from './path-containment.ts'
import { normalizeRoute } from './routes.ts'

export const MARKDOWN_CONTENT_TYPE = 'text/markdown; charset=utf-8'

/**
 * Dist / URL path for a page's Markdown artifact.
 * `/` → `index.md`; `/foo/bar` → `foo/bar.md`.
 */
export function markdownArtifactPath(route: string): string {
  if (route === '/') return 'index.md'
  return `${route.replace(/^\/+|\/+$/g, '')}.md`
}

/**
 * Map a request pathname (no query) to a docs route, including `/page.md`.
 * Returns null when the path cannot be a docs route.
 */
export function routeFromRequestPath(pathname: string): string | null {
  if (!pathname || pathname.includes('\0')) return null

  let value = pathname
  try {
    value = decodeURIComponent(pathname)
  } catch {
    return null
  }

  if (/\.md$/i.test(value)) {
    if (/^\/index\.md$/i.test(value)) return '/'
    const withoutExt = value.replace(/\.md$/i, '')
    if (!withoutExt || withoutExt === '/') return null
    try {
      return normalizeRoute(withoutExt)
    } catch {
      return null
    }
  }

  try {
    return normalizeRoute(value === '' ? '/' : value)
  } catch {
    return null
  }
}

/**
 * True when Accept prefers Markdown over HTML (q-values).
 * Path `*.md` requests do not need this — they always get Markdown.
 */
export function acceptsMarkdown(acceptHeader: string | undefined): boolean {
  if (!acceptHeader?.trim()) return false

  type WeightedMatch = { specificity: number; q: number }
  let markdown: WeightedMatch | null = null
  let html: WeightedMatch | null = null
  const record = (current: WeightedMatch | null, specificity: number, q: number) =>
    current === null ||
    specificity > current.specificity ||
    (specificity === current.specificity && q > current.q)
      ? { specificity, q }
      : current

  for (const part of acceptHeader.split(',')) {
    const segments = part.trim().split(';')
    const media = segments[0]?.trim().toLowerCase()
    if (!media) continue

    let q = 1
    for (const param of segments.slice(1)) {
      const match = /^\s*q\s*=\s*([0-9]+(?:\.[0-9]*)?|\.[0-9]+)\s*$/i.exec(param)
      if (!match) continue
      const parsed = Number(match[1])
      q = Number.isFinite(parsed) ? parsed : 0
    }

    if (media === 'text/markdown' || media === 'text/x-markdown') {
      markdown = record(markdown, 2, q)
    } else if (media === 'text/html' || media === 'application/xhtml+xml') {
      html = record(html, 2, q)
    } else if (media === 'text/*') {
      markdown = record(markdown, 1, q)
      html = record(html, 1, q)
    } else if (media === '*/*') {
      markdown = record(markdown, 0, q)
      html = record(html, 0, q)
    }
  }

  const markdownQ = markdown?.q ?? -1
  const htmlQ = html?.q ?? -1

  if (markdownQ <= 0) return false
  if (htmlQ <= 0) return true
  return markdownQ > htmlQ
}

export function stripBasePath(pathname: string, base: string): string {
  const normalizedBase = base === '/' ? '/' : base.replace(/\/+$/, '')
  if (normalizedBase === '/' || normalizedBase === '') return pathname
  if (pathname === normalizedBase) return '/'
  if (pathname.startsWith(`${normalizedBase}/`)) {
    return pathname.slice(normalizedBase.length) || '/'
  }
  return pathname
}

/**
 * 301 `/foo/` → `/foo` so Vite start/preview match nginx canonical URLs.
 * Site root `/` is left unchanged.
 */
export function createTrailingSlashRedirect(): Connect.NextHandleFunction {
  return (req, res, next) => {
    const rawUrl = req.url ?? '/'
    const qIndex = rawUrl.indexOf('?')
    const pathname = qIndex === -1 ? rawUrl : rawUrl.slice(0, qIndex)
    if (pathname === '/' || !pathname.endsWith('/')) {
      next()
      return
    }

    const query = qIndex === -1 ? '' : rawUrl.slice(qIndex)
    const canonical = pathname.replace(/\/+$/, '') || '/'
    res.statusCode = 301
    res.setHeader('Location', `${canonical}${query}`)
    res.end()
  }
}

type MarkdownLookup = (route: string) => Promise<string | null> | string | null

/**
 * Serve Markdown for `*.md` paths or when Accept prefers Markdown over HTML.
 */
export function createMarkdownMiddleware(options: {
  base?: string
  getMarkdown: MarkdownLookup
}): Connect.NextHandleFunction {
  const base = options.base ?? '/'

  return (req, res, next) => {
    void (async () => {
      try {
        const rawPath = (req.url ?? '/').split('?')[0] || '/'
        const pathname = stripBasePath(rawPath, base)
        res.setHeader('Vary', 'Accept')
        const wantsPath = /\.md$/i.test(pathname)
        const wantsAccept = !wantsPath && acceptsMarkdown(req.headers.accept)
        if (!wantsPath && !wantsAccept) {
          next()
          return
        }

        const route = routeFromRequestPath(pathname)
        if (!route) {
          next()
          return
        }

        const markdown = await options.getMarkdown(route)
        if (markdown === null) {
          if (wantsPath) {
            res.statusCode = 404
            res.setHeader('Content-Type', 'text/plain; charset=utf-8')
            res.end('Not found')
            return
          }
          next()
          return
        }

        res.statusCode = 200
        res.setHeader('Content-Type', MARKDOWN_CONTENT_TYPE)
        res.setHeader('Cache-Control', 'no-cache')
        res.end(markdown)
      } catch (error) {
        next(error)
      }
    })()
  }
}

/** Preview/static: read emitted `*.md` artifacts from dist. */
export function createDistMarkdownMiddleware(
  distDir: string,
  base = '/',
): Connect.NextHandleFunction {
  return createMarkdownMiddleware({
    base,
    getMarkdown: async (route) => {
      const file = path.join(distDir, markdownArtifactPath(route))
      if (!isInsideDir(distDir, file)) return null
      try {
        return await fs.readFile(file, 'utf8')
      } catch {
        return null
      }
    },
  })
}
