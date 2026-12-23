import assert from 'node:assert/strict'
import {describe, it} from 'node:test'
import {Window} from 'happy-dom'

const window = new Window({url: 'https://example.com/apps/mermaid-playground/'})
const globals = globalThis as unknown as Record<string, unknown>
globals.window = window
globals.document = window.document

const {persistSource} = await import('./persist.ts')
const {decodeSource} = await import('./shareCodec.ts')

describe('persistSource share payload', () => {
    it('returns the encoded payload it wrote to the URL', async () => {
        const source = 'flowchart LR\n  A --> B\n'
        const encoded = await persistSource(source)
        assert.ok(encoded)
        assert.equal(await decodeSource(encoded), source)
        assert.equal(new URL(window.location.href).searchParams.get('s'), encoded)
        window.close()
    })
})
