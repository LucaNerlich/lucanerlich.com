import assert from 'node:assert/strict'
import {describe, it} from 'node:test'
import {Window} from 'happy-dom'

const window = new Window({url: 'https://lucanerlich.com/apps/splitter/'})
const globals = globalThis as unknown as Record<string, unknown>
globals.window = window
globals.document = window.document
Object.defineProperty(globalThis, 'navigator', {value: window.navigator, configurable: true})
Object.defineProperty(window.navigator, 'globalPrivacyControl', {
    value: false,
    configurable: true,
})
Object.defineProperty(window.navigator, 'doNotTrack', {value: undefined, configurable: true})
Object.defineProperty(window, 'doNotTrack', {value: undefined, configurable: true})
globals.Event = window.Event

const {initUmami, trackUmamiPageview} = await import('../umami.ts')

describe('umami pageview tracking', () => {
    it('disables auto history tracking and flushes every queued pre-load pageview', () => {
        const sent: Array<Record<string, unknown>> = []
        initUmami()
        const script = window.document.querySelector('script')
        assert.ok(script)
        assert.equal(script.getAttribute('data-auto-track'), 'false')
        assert.equal(script.getAttribute('data-exclude-search'), 'true')
        assert.equal(script.getAttribute('data-exclude-hash'), 'true')

        trackUmamiPageview('/first', 'First page')
        trackUmamiPageview('/second', 'Second page')
        assert.equal(sent.length, 0, 'queued until the script loads')

        window.umami = {
            track: (payload) => {
                const props =
                    typeof payload === 'function' ? payload({}) : (payload ?? {})
                sent.push(props as Record<string, unknown>)
            },
        }
        script.dispatchEvent(new window.Event('load'))

        assert.deepEqual(
            sent.map((item) => item.url),
            ['/first', '/second'],
        )
        assert.deepEqual(
            sent.map((item) => item.title),
            ['First page', 'Second page'],
        )

        trackUmamiPageview('/third', 'Third page')
        assert.equal(sent.length, 3)
        script.dispatchEvent(new window.Event('load'))
        assert.equal(sent.length, 3, 'a second load does not replay flushed views')
    })
})
