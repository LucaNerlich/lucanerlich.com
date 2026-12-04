import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { SEARCH_TEXT_MAX } from './docs.ts'

describe('search index text cap', () => {
  it('keeps section bodies short enough for Fuse snippets', () => {
    assert.equal(SEARCH_TEXT_MAX, 600)
    assert.ok(SEARCH_TEXT_MAX >= 170)
  })
})
