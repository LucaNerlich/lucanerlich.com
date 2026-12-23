import {describe, it} from 'node:test'
import assert from 'node:assert/strict'
import {Window} from 'happy-dom'

const window = new Window({url: 'https://example.com/apps/splitter/'})
const globals = globalThis as unknown as Record<string, unknown>
globals.window = window
globals.document = window.document
Object.defineProperty(globalThis, 'navigator', {value: window.navigator, configurable: true})
globals.HTMLElement = window.HTMLElement
globals.HTMLInputElement = window.HTMLInputElement
globals.Node = window.Node
globals.Element = window.Element
globals.Event = window.Event
globals.KeyboardEvent = window.KeyboardEvent
globals.IS_REACT_ACT_ENVIRONMENT = true

const {act, createElement} = await import('react')
const {createRoot} = await import('react-dom/client')
const {default: SplitterApp} = await import('../_SplitterApp.tsx')
const {encodeState} = await import('./urlState.ts')
const {MAX_EXPENSES, MAX_PEOPLE, emptyState} = await import('./types.ts')

type AppState = ReturnType<typeof emptyState>

async function mountState(state: AppState) {
    window.localStorage.setItem('splitter:v1', await encodeState(state))
    const container = window.document.createElement('div')
    window.document.body.appendChild(container)
    const root = createRoot(container)
    await act(async () => {
        root.render(createElement(SplitterApp))
    })
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 30))
    })
    return {container, root}
}

function findButton(container: HTMLElement, text: string): HTMLButtonElement {
    const button = [...container.querySelectorAll('button')].find(
        (item) => item.textContent?.trim() === text,
    )
    assert.ok(button, `button "${text}" exists`)
    return button as HTMLButtonElement
}

async function typeInto(input: HTMLInputElement, value: string) {
    const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value',
    )?.set
    assert.ok(setter)
    await act(async () => {
        setter.call(input, value)
        input.dispatchEvent(new window.Event('input', {bubbles: true}))
    })
}

describe('Splitter cap controls', () => {
    it('disables adding people at the cap and preserves typed input', async () => {
        const state: AppState = {
            ...emptyState(),
            people: Array.from({length: MAX_PEOPLE}, (_, index) => ({
                id: `p${index}`,
                name: `Person ${index}`,
            })),
        }
        const {container, root} = await mountState(state)

        assert.match(container.textContent ?? '', /People limit reached/)
        const add = findButton(container, 'Add')
        assert.equal(add.disabled, true)
        const form = add.closest('form')
        const input = form?.querySelector<HTMLInputElement>('input[type="text"]')
        assert.ok(form && input)

        await typeInto(input, 'Overflow person')
        assert.equal(input.value, 'Overflow person')
        await act(async () => {
            form.dispatchEvent(new window.Event('submit', {bubbles: true, cancelable: true}))
        })
        assert.equal(input.value, 'Overflow person', 'typed name is preserved')

        await act(async () => {
            root.unmount()
        })
    })

    it('disables adding and duplicating expenses at the cap and preserves input', async () => {
        const state: AppState = {
            ...emptyState(),
            people: [{id: 'p0', name: 'Person 0'}],
            expenses: Array.from({length: MAX_EXPENSES}, (_, index) => ({
                id: `e${index}`,
                description: `Expense ${index}`,
                cents: 100,
                paidBy: 'p0',
                participants: ['p0'],
                split: {mode: 'equal' as const},
            })),
        }
        const {container, root} = await mountState(state)

        assert.match(container.textContent ?? '', /Expense limit reached/)
        const add = findButton(container, 'Add expense')
        assert.equal(add.disabled, true)
        const duplicate = findButton(container, 'Duplicate')
        assert.equal(duplicate.disabled, true)

        const form = add.closest('form')
        const input = form?.querySelector<HTMLInputElement>('input[type="text"]')
        assert.ok(form && input)
        await typeInto(input, 'Overflow expense')
        await act(async () => {
            form.dispatchEvent(new window.Event('submit', {bubbles: true, cancelable: true}))
        })
        assert.equal(input.value, 'Overflow expense', 'typed description is preserved')

        await act(async () => {
            root.unmount()
        })
    })
})
