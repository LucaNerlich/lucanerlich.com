import { promises as fs } from 'node:fs'
import path from 'node:path'
import type { Connect, Plugin } from 'vite'
import { expandSsiIncludes } from '../scripts/chrome-ssi.mjs'

/**
 * Expand nginx-style SSI includes when serving prerendered HTML via `vite preview`
 * (Coolify/Docker nginx does this with `ssi on`).
 */
export function ssiPreviewPlugin(): Plugin {
  return {
    name: 'docs-ssi-preview',
    configurePreviewServer(server) {
      const distDir = path.resolve(server.config.root, server.config.build.outDir)
      // Register before Vite's static handler so includes expand for local preview.
      server.middlewares.use(createSsiMiddleware(distDir))
    },
  }
}

function createSsiMiddleware(distDir: string): Connect.NextHandleFunction {
  return (req, res, next) => {
    void (async () => {
      try {
        let urlPath: string
        try {
          urlPath = decodeURIComponent((req.url ?? '/').split('?')[0] || '/')
        } catch {
          res.statusCode = 404
          res.end()
          return
        }
        const filePath = resolveHtmlFile(distDir, urlPath)
        if (!filePath) {
          next()
          return
        }

        let raw: string
        try {
          raw = await fs.readFile(filePath, 'utf8')
        } catch {
          next()
          return
        }
        if (!raw.includes('<!--#include')) {
          next()
          return
        }

        const expanded = await expandSsiIncludes(raw, async (virtual: string) => {
          const target = path.join(distDir, ...virtual.split('/').filter(Boolean))
          const relative = path.relative(distDir, target)
          if (relative.startsWith('..') || path.isAbsolute(relative)) {
            throw new Error(`SSI include escapes dist: ${virtual}`)
          }
          return fs.readFile(target, 'utf8')
        })

        res.statusCode = 200
        res.setHeader('Content-Type', 'text/html; charset=utf-8')
        res.setHeader('Cache-Control', 'no-store')
        res.end(expanded)
      } catch (error) {
        next(error)
      }
    })()
  }
}

function resolveHtmlFile(distDir: string, urlPath: string): string | null {
  if (urlPath.includes('\0')) return null

  const candidates: string[] = []
  if (urlPath.endsWith('.html')) {
    candidates.push(path.join(distDir, urlPath))
  } else if (urlPath.endsWith('/')) {
    candidates.push(path.join(distDir, urlPath, 'index.html'))
  } else {
    candidates.push(path.join(distDir, urlPath, 'index.html'))
    candidates.push(path.join(distDir, `${urlPath}.html`))
    candidates.push(path.join(distDir, urlPath))
  }

  for (const candidate of candidates) {
    const relative = path.relative(distDir, candidate)
    if (relative.startsWith('..') || path.isAbsolute(relative)) continue
    if (candidate.endsWith('.html')) return candidate
  }
  return null
}
