import assert from 'node:assert/strict'
import {describe, it} from 'node:test'
import {readFileSync} from 'node:fs'
import {acceptsMarkdown, createMarkdownMiddleware} from './markdown-negotiate.ts'

describe('acceptsMarkdown', () => {
  it('prefers markdown when html is absent', () => {
    assert.equal(acceptsMarkdown('text/markdown'), true)
  })

  it('treats q=0 as not acceptable', () => {
    assert.equal(acceptsMarkdown('text/markdown;q=0'), false)
    assert.equal(acceptsMarkdown('text/markdown;q=0.'), false)
    assert.equal(acceptsMarkdown('text/markdown;q=0, */*'), false)
  })

  it('compares q-values when both are present', () => {
    assert.equal(acceptsMarkdown('text/markdown;q=0.5, text/html;q=0.9'), false)
    assert.equal(acceptsMarkdown('text/markdown;q=0.9, text/html;q=0.5'), true)
  })

  it('applies wildcard ranges with lower specificity than explicit types', () => {
    assert.equal(acceptsMarkdown('text/markdown;q=0.1, */*;q=0.9'), false)
    assert.equal(acceptsMarkdown('text/markdown;q=0.9, */*;q=0.5'), true)
    assert.equal(acceptsMarkdown('text/markdown;q=0.9, text/*;q=0.5'), true)
    assert.equal(acceptsMarkdown('text/markdown;q=0, */*'), false)
    assert.equal(acceptsMarkdown('text/html;q=0, text/markdown;q=0.5'), true)
    assert.equal(acceptsMarkdown('*/*'), false)
    assert.equal(acceptsMarkdown('text/*'), false)
  })
})

type NginxMap = {
  source: string
  default: string
  rules: Array<{regex: RegExp; value: string}>
}

const unquote = (value: string) =>
  value.startsWith('"') && value.endsWith('"') ? value.slice(1, -1) : value

function loadNginxMaps(file: string): Map<string, NginxMap> {
  const lines = readFileSync(file, 'utf8').split('\n')
  const maps = new Map<string, NginxMap>()
  let i = 0
  while (i < lines.length) {
    const match = /^map\s+("[^"]+"|\S+)\s+\$(\w+)\s*\{$/.exec(lines[i].trim())
    if (!match) {
      i += 1
      continue
    }
    const source = unquote(match[1])
    const out = match[2]
    i += 1
    let defaultValue = ''
    const rules: NginxMap['rules'] = []
    while (i < lines.length && lines[i].trim() !== '}') {
      const line = lines[i].trim()
      i += 1
      if (!line || line.startsWith('#')) continue
      if (line.startsWith('default ')) {
        defaultValue = unquote(line.slice(8).replace(/;$/, '').trim())
        continue
      }
      const rule = /^"([^"]*)"\s+(.+);$/.exec(line)
      if (!rule) continue
      let pattern = rule[1]
      let flags = ''
      if (pattern.startsWith('~*')) {
        flags = 'i'
        pattern = pattern.slice(2)
      } else if (pattern.startsWith('~')) {
        pattern = pattern.slice(1)
      }
      rules.push({regex: new RegExp(pattern, flags), value: unquote(rule[2].trim())})
    }
    if (lines[i]?.trim() === '}') i += 1
    maps.set(out, {source, default: defaultValue, rules})
  }
  return maps
}

function evaluateNginxAccept(maps: Map<string, NginxMap>, accept: string): string {
  const memo = new Map<string, string>()
  const substitute = (template: string, match: RegExpExecArray) =>
    template.replace(/\$\{(\w+)\}|\$(\w+)/g, (_, braced: string, bare: string) => {
      const key = braced ?? bare
      return match.groups?.[key] ?? ''
    })
  const evaluate = (name: string): string => {
    if (name === 'http_accept') return accept
    if (memo.has(name)) return memo.get(name)!
    const map = maps.get(name)
    if (!map) return ''
    const source = map.source.replace(/\$([a-zA-Z_][a-zA-Z0-9_]*)/g, (_, inner: string) =>
      evaluate(inner),
    )
    let result = map.default
    for (const rule of map.rules) {
      const match = rule.regex.exec(source)
      if (match) {
        result = substitute(rule.value, match)
        break
      }
    }
    memo.set(name, result)
    return result
  }
  return evaluate('markdown_negotiate')
}

describe('nginx Accept negotiation parity', () => {
  const headers = [
    'text/markdown',
    'text/x-markdown',
    'text/markdown;q=0',
    'text/markdown;q=0.',
    'text/markdown;q=0, */*',
    'text/markdown;q=0.1, */*;q=0.9',
    'text/markdown;q=0.9, */*;q=0.5',
    'text/markdown;q=0.9, text/*;q=0.5',
    'text/markdown;q=1, text/html;q=0.5',
    'text/markdown;q=0.9, text/html;q=0.5',
    'text/markdown;q=0.5, text/html;q=0.9',
    'text/markdown, text/html;q=0.9',
    'text/html;q=0, text/markdown;q=0.5',
    'text/html,application/xhtml+xml,*/*;q=0.8',
    'text/*',
    '*/*',
  ]

  it('matches acceptsMarkdown for the q-value and wildcard matrix', () => {
    for (const file of ['../docker/nginx.conf', '../docker/coolify-nginx.conf']) {
      const maps = loadNginxMaps(new URL(file, import.meta.url).pathname)
      for (const accept of headers) {
        assert.equal(
          evaluateNginxAccept(maps, accept),
          acceptsMarkdown(accept) ? 'md' : '',
          `${file}: ${accept}`,
        )
      }
    }
  })
})

describe('createMarkdownMiddleware Vary header', () => {
  async function run(url: string, accept: string, markdown: string | null) {
    const headers: Record<string, string | number> = {}
    const res = {
      statusCode: 0,
      setHeader(name: string, value: string | number) {
        headers[name.toLowerCase()] = value
      },
      end() {},
    }
    let nextCalled = false
    const handler = createMarkdownMiddleware({getMarkdown: () => markdown})
    handler({url, headers: {accept}} as never, res as never, () => {
      nextCalled = true
    })
    await new Promise((resolve) => setImmediate(resolve))
    return {headers, nextCalled}
  }

  it('sets Vary: Accept on HTML passthrough responses', async () => {
    const result = await run('/foo', 'text/html', '# doc')
    assert.equal(result.nextCalled, true)
    assert.equal(result.headers.vary, 'Accept')
  })

  it('sets Vary: Accept on Markdown and 404 responses', async () => {
    const markdown = await run('/foo', 'text/markdown', '# doc')
    assert.equal(markdown.nextCalled, false)
    assert.equal(markdown.headers.vary, 'Accept')
    const missing = await run('/foo.md', 'text/markdown', null)
    assert.equal(missing.headers.vary, 'Accept')
  })
})
