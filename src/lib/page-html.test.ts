import {describe, it} from 'node:test'
import assert from 'node:assert/strict'
import {Window} from 'happy-dom'

const window = new Window({url: 'https://example.com/a'})
const globals = globalThis as unknown as Record<string, unknown>
globals.window = window
globals.document = window.document
globals.DOMParser = window.DOMParser
window.document.documentElement.dataset.route = '/a'
window.document.body.innerHTML =
    '<main id="main-content"><div class="doc-content">A-HTML</div></main>'

const page = (route: string, html = '') => ({
    route,
    title: 'T',
    description: '',
    html,
    headings: [],
    breadcrumb: [],
    source: '',
    hidden: false,
})

const {resolvePageHtml, ensurePageHtml} = await import('./page-html.ts')

describe('page-html route cache', () => {
    it('uses the initial DOM only for its own route and fetches other routes', async () => {
        assert.equal(resolvePageHtml(page('/a')), 'A-HTML')

        window.history.pushState(null, '', '/b')
        assert.equal(resolvePageHtml(page('/b')), '')

        let calls = 0
        globals.fetch = async () => {
            calls += 1
            return {
                ok: true,
                text: async () =>
                    '<main id="main-content"><div class="doc-content">B-HTML</div></main>',
            } as Response
        }

        assert.equal(await ensurePageHtml('/b'), 'B-HTML')
        assert.equal(calls, 1)
        window.close()
    })
})
