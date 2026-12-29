import assert from 'node:assert/strict'
import {describe, it} from 'node:test'
import {Window} from 'happy-dom'

const window = new Window({url: 'https://example.com/'})
const globals = globalThis as unknown as Record<string, unknown>
globals.window = window
globals.document = window.document
Object.defineProperty(globalThis, 'navigator', {value: window.navigator, configurable: true})
globals.HTMLElement = window.HTMLElement
globals.Node = window.Node
globals.Element = window.Element
globals.Event = window.Event
globals.KeyboardEvent = window.KeyboardEvent
globals.IS_REACT_ACT_ENVIRONMENT = true

const {act, createElement} = await import('react')
const {createRoot} = await import('react-dom/client')
const {default: SearchDialog, SearchStatus} = await import('../components/SearchDialog.tsx')

describe('SearchLoading dialog', () => {
    it('renders a visible loading dialog and closes from the Close button and Escape', async () => {
        const container = window.document.createElement('div')
        window.document.body.appendChild(container)
        const root = createRoot(container)
        let closed = 0

        await act(async () => {
            const onClose = () => { closed += 1 }
            root.render(createElement(SearchDialog, {hasToc: false, onClose, children: createElement(SearchStatus, {onClose})}))
        })
        const dialog = container.querySelector('[role="dialog"]')
        assert.ok(dialog, 'loading dialog is visible')
        assert.equal(dialog?.querySelector('[aria-busy]')?.getAttribute('aria-busy'), 'true')
        assert.match(container.textContent ?? '', /Loading search/)

        const closeButton = container.querySelector('button')
        assert.ok(closeButton)
        await act(async () => {
            closeButton.click()
        })
        assert.equal(closed, 1, 'Close dismisses loading dialog')

        await act(async () => {
            window.document.dispatchEvent(new window.KeyboardEvent('keydown', {key: 'Escape'}))
        })
        assert.equal(closed, 2, 'Escape dismisses loading dialog')

        await act(async () => {
            root.unmount()
        })
    })
})
