import assert from 'node:assert/strict'
import {describe, it} from 'node:test'
import {mkdtemp, mkdir, rm, writeFile} from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import {buildDocs} from './docs.ts'
import {redirects} from '../redirects.ts'
import {normalizeRoute} from './routes.ts'

function stubRoutesForRedirects(): string[] {
  const toByFrom = new Map<string, string>()
  for (const entry of redirects) {
    const to = normalizeRoute(entry.to, 'redirects.to')
    for (const from of Array.isArray(entry.from) ? entry.from : [entry.from]) {
      toByFrom.set(normalizeRoute(from, 'redirects.from'), to)
    }
  }
  const routes = new Set<string>(['/'])
  for (const to of toByFrom.values()) {
    let route = to
    const seen = new Set<string>()
    while (toByFrom.has(route) && !seen.has(route)) {
      seen.add(route)
      route = toByFrom.get(route)!
    }
    routes.add(route)
  }
  return [...routes]
}

describe('draft index links', () => {
  it('warns for a folder-form link to a draft index and resolves published folders', async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'docs-draft-index-'))
    try {
      for (const route of stubRoutesForRedirects()) {
        if (route === '/other') continue
        const rel = route === '/' ? 'index.md' : `${route.slice(1)}.md`
        const file = path.join(root, ...rel.split('/'))
        await mkdir(path.dirname(file), {recursive: true})
        await writeFile(file, `---\ntitle: ${route}\n---\n\n# ${route}\n`)
      }
      await mkdir(path.join(root, 'guides'), {recursive: true})
      await mkdir(path.join(root, 'published'), {recursive: true})
      await writeFile(
        path.join(root, 'guides', 'index.md'),
        '---\ntitle: Guides\ndraft: true\n---\n\n# Guides\n',
      )
      await writeFile(
        path.join(root, 'published', 'index.md'),
        '---\ntitle: Published\n---\n\n# Published\n',
      )
      await writeFile(
        path.join(root, 'other.md'),
        '---\ntitle: Other\n---\n\n[Guides](guides/)\n\n[Published](published/)\n',
      )
      const warnings: string[] = []
      const model = await buildDocs(root, {}, {warn: (message) => warnings.push(message)}, '/', null)
      assert.ok(
        warnings.some((warning) =>
          warning.includes('other.md: link points to a draft page (guides/)'),
        ),
        `expected draft warning, got: ${warnings.join(' | ')}`,
      )
      assert.ok(
        !warnings.some((warning) => warning.includes('published/')),
        `published folder link should not warn: ${warnings.join(' | ')}`,
      )
      assert.ok(model.markdownByRoute['/other'])
    } finally {
      await rm(root, {recursive: true, force: true})
    }
  })
})
