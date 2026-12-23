import assert from 'node:assert/strict'
import {describe, it} from 'node:test'
import {
    COMPRESSED_PREFIX,
    SHARE_PARAM,
    buildShareUrl,
    decodeSource,
    encodeSource,
    readEncodedFromUrl,
    writeEncodedToUrl,
} from './shareCodec.ts'

describe('shareCodec', () => {
    it('round-trips Mermaid source', async () => {
        const source = `flowchart LR\n    A --> B\n`
        const encoded = await encodeSource(source)
        assert.ok(encoded.startsWith(COMPRESSED_PREFIX) || encoded.length > 0)
        assert.equal(await decodeSource(encoded), source)
    })

    it('rejects empty/invalid payloads', async () => {
        assert.equal(await decodeSource(''), null)
        assert.equal(await decodeSource('z.!!!'), null)
    })

    it('round-trips a large non-ASCII diagram within the char cap', async () => {
        const source = '漢'.repeat(70_000)
        const encoded = await encodeSource(source)
        assert.equal(await decodeSource(encoded), source)
    })

    it('rejects oversized bare and compressed payloads before base64 decoding', async () => {
        const original = globalThis.atob
        let calls = 0
        globalThis.atob = (value: string) => {
            calls += 1
            return original(value)
        }
        try {
            assert.equal(await decodeSource('a'.repeat(600_000)), null)
            assert.equal(await decodeSource(`z.${'a'.repeat(600_000)}`), null)
            assert.equal(calls, 0)
        } finally {
            globalThis.atob = original
        }
    })

    it('reads and writes the s query param', async () => {
        const encoded = await encodeSource('flowchart TD\n  A --> B\n')
        const url = writeEncodedToUrl(
            new URL('https://lucanerlich.com/apps/mermaid-playground/'),
            encoded,
        )
        assert.equal(url.searchParams.get(SHARE_PARAM), encoded)
        assert.equal(readEncodedFromUrl(url), encoded)
        assert.equal(url.hash, '')
    })

    it('builds a shareable absolute URL', async () => {
        const share = await buildShareUrl(
            'https://lucanerlich.com/apps/mermaid-playground/',
            'flowchart LR\n  A --> B\n',
        )
        const url = new URL(share)
        assert.equal(url.pathname, '/apps/mermaid-playground/')
        assert.ok(url.searchParams.get(SHARE_PARAM))
        assert.equal(
            await decodeSource(url.searchParams.get(SHARE_PARAM) ?? ''),
            'flowchart LR\n  A --> B\n',
        )
    })
})
