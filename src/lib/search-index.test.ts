import assert from 'node:assert/strict'
import {describe, it} from 'node:test'
import {loadSearchIndex, prefetchSearchIndex} from './search-index.ts'

const globals = globalThis as unknown as Record<string, unknown>

describe('search-index prefetch', () => {
    it('swallows a failed prefetch rejection while loadSearchIndex still rejects', async () => {
        const unhandled: unknown[] = []
        const onUnhandled = (reason: unknown) => unhandled.push(reason)
        process.on('unhandledRejection', onUnhandled)
        const originalFetch = globalThis.fetch
        globals.fetch = async () => {
            throw new Error('offline')
        }
        try {
            prefetchSearchIndex()
            await new Promise((resolve) => setTimeout(resolve, 20))
            await assert.rejects(() => loadSearchIndex(), /offline/)
            await new Promise((resolve) => setTimeout(resolve, 20))
            assert.equal(unhandled.length, 0)
        } finally {
            globals.fetch = originalFetch
            process.off('unhandledRejection', onUnhandled)
        }
    })
})
