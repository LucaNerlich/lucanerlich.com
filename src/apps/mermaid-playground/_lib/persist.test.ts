import {describe, it} from 'node:test'
import assert from 'node:assert/strict'
import {Window} from 'happy-dom'

const window = new Window({url: 'https://example.com/apps/mermaid-playground/?s=stale'})
const globals = globalThis as unknown as Record<string, unknown>
globals.window = window
globals.document = window.document

const {persistSource, resolveInitialSource} = await import('./persist.ts')

describe('persistSource', () => {
    it('clears a stale URL payload when encoding fails', async () => {
        const newer = 'x'.repeat(100_001)
        await persistSource(newer)
        assert.equal(new URL(window.location.href).searchParams.get('s'), null)
        assert.equal(await resolveInitialSource(), newer)
    })

    it('does not let a superseded slow encode restore the URL payload', async () => {
        const {writeEncodedToUrl} = await import('./shareCodec.ts')
        const stale = writeEncodedToUrl(
            new URL(window.location.href),
            'stale',
        ).toString()
        window.history.replaceState(null, '', stale)

        const slow = persistSource('a'.repeat(100_000))
        const failing = persistSource('x'.repeat(100_001))
        await Promise.all([slow, failing])

        assert.equal(new URL(window.location.href).searchParams.get('s'), null)
        assert.equal(await resolveInitialSource(), 'x'.repeat(100_001))
        window.close()
    })
})
