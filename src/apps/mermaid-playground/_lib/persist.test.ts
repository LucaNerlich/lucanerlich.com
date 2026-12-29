import {describe, it} from 'node:test'
import assert from 'node:assert/strict'
import {installDom} from '../../../../scripts/test-dom.ts'

const window = installDom('https://example.com/apps/mermaid-playground/?s=stale')

const {markLocalDraft, persistSource, resolveInitialSource} = await import('./persist.ts')
const {encodeSource} = await import('./shareCodec.ts')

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

    it('prefers a pending local draft over the stale URL payload', async () => {
        window.history.replaceState(
            null,
            '',
            'https://example.com/apps/mermaid-playground/?s=stale',
        )
        markLocalDraft('newer local draft')
        assert.equal(await resolveInitialSource(), 'newer local draft')
    })

    it('still prefers a fresh share link over an older local draft', async () => {
        window.history.replaceState(
            null,
            '',
            'https://example.com/apps/mermaid-playground/?s=old',
        )
        markLocalDraft('local draft')
        const encoded = await encodeSource('fresh shared source')
        window.history.replaceState(
            null,
            '',
            `https://example.com/apps/mermaid-playground/?s=${encoded}`,
        )
        assert.equal(await resolveInitialSource(), 'fresh shared source')
        window.close()
    })
})
