import {describe, it} from 'node:test'
import assert from 'node:assert/strict'
import {Window} from 'happy-dom'

const window = new Window({url: 'https://example.com/apps/mermaid-playground/'})
const globals = globalThis as unknown as Record<string, unknown>
globals.window = window
globals.document = window.document
Object.defineProperty(globalThis, 'navigator', {value: window.navigator, configurable: true})
globals.HTMLElement = window.HTMLElement
globals.Node = window.Node
globals.Event = window.Event
globals.IS_REACT_ACT_ENVIRONMENT = true

const {act, createElement} = await import('react')
const {createRoot} = await import('react-dom/client')
const {usePlaygroundSource} = await import('./usePlaygroundSource.ts')
const {DEFAULT_SOURCE} = await import('./defaultSource.ts')

type Api = ReturnType<typeof usePlaygroundSource>
let api: Api | null = null

function Harness() {
    api = usePlaygroundSource()
    return createElement('div', null, api.source)
}

async function mount() {
    api = null
    window.history.replaceState(null, '', '/apps/mermaid-playground/')
    const container = window.document.createElement('div')
    window.document.body.appendChild(container)
    const root = createRoot(container)
    await act(async () => {
        root.render(createElement(Harness))
    })
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10))
    })
    assert.equal(api?.hydrated, true, 'mount hydrate finished')
    return root
}

describe('usePlaygroundSource pending draft history', () => {
    it('undo then redo within the debounce restores the typed draft', async () => {
        window.localStorage.clear()
        const root = await mount()

        await act(async () => {
            api?.setDraft('flowchart LR\n  A --> B')
        })
        assert.equal(api?.source, 'flowchart LR\n  A --> B')

        await act(async () => {
            api?.undo()
        })
        assert.equal(api?.source, DEFAULT_SOURCE)

        await act(async () => {
            api?.redo()
        })
        assert.equal(api?.source, 'flowchart LR\n  A --> B')

        await act(async () => {
            root.unmount()
        })
    })

    it('redo after undo and a new pending edit drops the stale redo branch', async () => {
        window.localStorage.clear()
        const root = await mount()

        await act(async () => {
            api?.commit('flowchart LR\n  Old --> Branch')
        })
        await act(async () => {
            api?.undo()
        })
        assert.equal(api?.source, DEFAULT_SOURCE)

        await act(async () => {
            api?.setDraft('flowchart LR\n  New --> Draft')
        })
        await act(async () => {
            api?.redo()
        })
        assert.equal(api?.source, 'flowchart LR\n  New --> Draft')

        await act(async () => {
            api?.undo()
        })
        assert.equal(api?.source, DEFAULT_SOURCE, 'old redo branch was truncated')

        await act(async () => {
            root.unmount()
        })
    })
})
