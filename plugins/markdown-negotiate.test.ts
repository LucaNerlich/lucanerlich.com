import assert from 'node:assert/strict'
import {describe, it} from 'node:test'
import {acceptsMarkdown} from './markdown-negotiate.ts'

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
})
