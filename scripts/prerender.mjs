import { promises as fs } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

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

let written = 0
for (const route of routes) {
  const rendered = entry.render(route)
  const title = route === '/' ? site.title : `${rendered.title} · ${site.title}`
  const description = rendered.description || site.description
  const html = inject(template, {
    body: rendered.html,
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

const notFound = entry.render('/__not-found__/')
const notFoundHtml = inject(template, {
  body: notFound.html,
  title: `Page not found · ${site.title}`,
  description: site.description,
  route: '/__not-found__/',
})
await fs.writeFile(path.join(distDir, '404.html'), notFoundHtml)

await fs.rm(ssrDir, { recursive: true, force: true })

console.log(`Prerendered ${written} documentation pages to ${path.relative(root, distDir)}/`)

function inject(template, { body, title, description, route }) {
  const safeTitle = escapeHtml(title)
  const safeDescription = escapeHtml(description)
  const safeRoute = escapeHtml(route)

  let html = template.replace(/<title>[\s\S]*?<\/title>/, `<title>${safeTitle}</title>`)
  html = html.replace(/<html([^>]*)>/, `<html$1 data-route="${safeRoute}">`)

  const descriptionTag = `<meta name="description" content="${safeDescription}" />`
  if (/<meta[^>]*name="description"[^>]*>/.test(html)) {
    html = html.replace(/<meta[^>]*name="description"[^>]*>/, descriptionTag)
  } else {
    html = html.replace('</head>', `    ${descriptionTag}\n  </head>`)
  }

  const meta = [
    `<meta property="og:title" content="${safeTitle}" />`,
    `<meta property="og:description" content="${safeDescription}" />`,
    `<meta property="og:type" content="website" />`,
  ].join('\n    ')

  html = html.replace('</head>', `    ${meta}\n  </head>`)
  html = html.replace('<div id="root"></div>', `<div id="root">${body}</div>`)

  return html
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}
