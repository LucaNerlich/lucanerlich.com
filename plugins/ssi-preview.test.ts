import assert from 'node:assert/strict'
import {describe, it} from 'node:test'
import path from 'node:path'
import {ssiPreviewPlugin} from './ssi-preview.ts'

type Middleware = (req: {url: string}, res: any, next: (error?: unknown) => void) => void

const middlewareFor = (distDir: string): Middleware => {
    let handler: Middleware | null = null
    const plugin = ssiPreviewPlugin()
    ;(plugin.configurePreviewServer as any)({
        config: {root: process.cwd(), build: {outDir: path.relative(process.cwd(), distDir)}},
        middlewares: {use: (fn: Middleware) => (handler = fn)},
    })
    assert.ok(handler)
    return handler!
}

const invoke = async (middleware: Middleware, url: string) => {
    const result = {nextCalls: 0, nextError: false, status: 200, ended: false}
    const req = {url}
    const res = {
        statusCode: 200,
        setHeader() {},
        end() {
            result.ended = true
            result.status = this.statusCode
        },
    }
    middleware(req, res, (error?: unknown) => {
        result.nextCalls += 1
        result.nextError = error !== undefined
    })
    await new Promise((resolve) => setTimeout(resolve, 20))
    return result
}

describe('ssiPreviewPlugin malformed URLs', () => {
    it('responds 404 instead of throwing or falling through', async () => {
        const middleware = middlewareFor(path.join(process.cwd(), 'nonexistent-preview-dist'))
        for (const url of ['/%ZZ', '/%E0%A4%A', '/%ZZ.html', '/%E0%A4%A.html']) {
            const result = await invoke(middleware, url)
            assert.equal(result.status, 404, url)
            assert.equal(result.ended, true, url)
            assert.equal(result.nextCalls, 0, url)
        }
    })

    it('falls through for a valid non-SSI page', async () => {
        const middleware = middlewareFor(path.join(process.cwd(), 'nonexistent-preview-dist'))
        const result = await invoke(middleware, '/missing.html')
        assert.equal(result.nextCalls, 1)
        assert.equal(result.nextError, false)
    })
})
