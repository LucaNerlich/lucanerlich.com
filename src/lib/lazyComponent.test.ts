import {describe, it} from 'node:test'
import assert from 'node:assert/strict'
import {Window} from 'happy-dom'

const window = new Window({url: 'https://example.com/'})
const globals = globalThis as unknown as Record<string, unknown>
globals.window = window
globals.document = window.document
globals.IS_REACT_ACT_ENVIRONMENT = true

const {act, createElement} = await import('react')
const {createRoot} = await import('react-dom/client')
const {lazyComponent} = await import('../components/LazyComponent.tsx')

describe('lazyComponent', () => {
    it('drops a rejected import so a fresh lazy component can load on retry', async () => {
        let failures = 0
        const loader = async () => {
            if (failures === 0) {
                failures += 1
                throw new Error('chunk missing')
            }
            return {
                default: () => createElement('div', null, 'palette loaded'),
            }
        }
        const {Lazy, load} = lazyComponent(loader)
        await assert.rejects(() => load(), /chunk missing/)
        const container = window.document.createElement('div')
        window.document.body.appendChild(container)
        const root = createRoot(container)
        await act(async () => {
            root.render(
                createElement(Lazy, {props: {}}),
            )
        })
        await act(async () => {
            await new Promise((resolve) => setTimeout(resolve, 10))
        })
        assert.match(container.textContent ?? '', /palette loaded/)

        await act(async () => root.unmount())
        container.remove()
        window.close()
    })
})
