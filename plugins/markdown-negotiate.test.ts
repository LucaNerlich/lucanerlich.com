import assert from 'node:assert/strict'
import {describe, it} from 'node:test'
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
