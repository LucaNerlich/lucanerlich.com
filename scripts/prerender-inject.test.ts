import {describe, it} from 'node:test'
import assert from 'node:assert/strict'
import {inject} from './prerender-inject.mjs'

const template =
  '<!doctype html><html lang="en"><head><title>Old</title><meta name="description" content="old" /></head><body><div id="root"></div></body></html>'

describe('prerender inject', () => {
  it('preserves literal dollar replacement patterns in body and metadata', () => {
    const body = "<pre>echo \"Script PID: $$\"; cost$$center; $& $' $`</pre>"
    const result = inject(template, {
      body,
      title: "Title $$ $' $`",
      description: "Description $$ $' $`",
      route: '/demo',
    })

    assert.ok(result.includes('Script PID: $$'))
    assert.ok(result.includes('cost$$center'))
    assert.ok(result.includes("$& $' $`"))
    assert.ok(result.includes("<title>Title $$ $' $`</title>"))
    assert.ok(result.includes("content=\"Description $$ $' $`\""))
    assert.equal((result.match(/<\/html>/g) ?? []).length, 1)
  })
})
