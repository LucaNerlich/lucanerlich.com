import { escapeHtml } from './escape-html.ts'

export function inject(
  template: string,
  { body, title, description, route }: { body: string; title: string; description: string; route: string },
): string {
  const safeTitle = escapeHtml(title)
  const safeDescription = escapeHtml(description)
  const safeRoute = escapeHtml(route)

  let html = template.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${safeTitle}</title>`)
  html = html.replace(/<html([^>]*)>/, (_, attrs) => `<html${attrs} data-route="${safeRoute}">`)

  const descriptionTag = `<meta name="description" content="${safeDescription}" />`
  if (/<meta[^>]*name="description"[^>]*>/.test(html)) {
    html = html.replace(/<meta[^>]*name="description"[^>]*>/, () => descriptionTag)
  } else {
    html = html.replace('</head>', () => `    ${descriptionTag}\n  </head>`)
  }

  const meta = [
    `<meta property="og:title" content="${safeTitle}" />`,
    `<meta property="og:description" content="${safeDescription}" />`,
    `<meta property="og:type" content="website" />`,
  ].join('\n    ')

  html = html.replace('</head>', () => `    ${meta}\n  </head>`)
  html = html.replace('<div id="root"></div>', () => `<div id="root">${body}</div>`)

  return html
}
