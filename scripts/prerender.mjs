import { promises as fs } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  CHROME_SIDEBAR_PATH,
  CHROME_TOPBAR_PATH,
  replaceChromeWithIncludes,
} from './chrome-ssi.mjs'
import { inject } from './prerender-inject.mjs'

const root = process.cwd()
const distDir = path.resolve(root, process.env.DOCS_DIST_DIR ?? 'dist')
const ssrDir = path.resolve(root, process.env.DOCS_SSR_DIR ?? 'dist-ssr')

const entryPath = path.join(ssrDir, 'entry-server.js')
const entry = await import(pathToFileURL(entryPath).href)
const templatePath = path.join(distDir, 'index.html')
const template = await fs.readFile(templatePath, 'utf8')
const site = entry.getSite()

const routes = entry.getRoutes()
if (!Array.isArray(routes) || routes.length === 0) {
  throw new Error('No documentation routes were generated')
}

const chrome = entry.renderChrome()
const chromeDir = path.join(distDir, 'assets', 'chrome')
await fs.mkdir(chromeDir, { recursive: true })
await fs.writeFile(path.join(distDir, ...CHROME_TOPBAR_PATH.split('/').filter(Boolean)), chrome.topbar)
await fs.writeFile(
  path.join(distDir, ...CHROME_SIDEBAR_PATH.split('/').filter(Boolean)),
  chrome.sidebar,
)

let written = 0
for (const route of routes) {
  const rendered = entry.render(route)
  const title = route === '/' ? site.title : `${rendered.title} · ${site.title}`
  const description = rendered.description || site.description
  const body = replaceChromeWithIncludes(rendered.html, chrome)
  const html = inject(template, {
    body,
    title,
    description,
    route,
  })

  const outFile =
    route === '/'
      ? templatePath
      : path.join(distDir, ...route.replace(/^\/+|\/+$/g, '').split('/'), 'index.html')

  await fs.mkdir(path.dirname(outFile), { recursive: true })
  await fs.writeFile(outFile, html)
  written += 1
}

const notFound = entry.render('/__not-found__')
const notFoundHtml = inject(template, {
  body: replaceChromeWithIncludes(notFound.html, chrome),
  title: `Page not found · ${site.title}`,
  description: site.description,
  route: '/__not-found__',
})
await fs.writeFile(path.join(distDir, '404.html'), notFoundHtml)

await fs.rm(ssrDir, { recursive: true, force: true })

console.log(
  `Prerendered ${written} documentation pages to ${path.relative(root, distDir)}/ ` +
    `(shared chrome → assets/chrome/)`,
)




