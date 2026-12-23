import {describe, it} from 'node:test'
import assert from 'node:assert/strict'
import {Window} from 'happy-dom'

const window = new Window({url: 'https://example.com/'})
const globals = globalThis as unknown as Record<string, unknown>
globals.window = window
globals.document = window.document
globals.HTMLElement = window.HTMLElement
globals.Node = window.Node
globals.IS_REACT_ACT_ENVIRONMENT = true

const {act, createElement, useRef} = await import('react')
const {createRoot} = await import('react-dom/client')
const {useModalFocus} = await import('./useModalFocus.ts')

let closed = 0
const close = () => {
    closed += 1
}

const Harness = ({open}: {open: boolean}) => {
    const panelRef = useRef<HTMLDivElement>(null)
    useModalFocus(open, panelRef, close)
    return createElement(
        'div',
        null,
        createElement('div', {id: 'background'}, 'background'),
        createElement('button', {id: 'trigger', type: 'button'}, 'trigger'),
        open
            ? createElement(
                  'div',
                  null,
                  createElement('button', {
                      id: 'scrim',
                      type: 'button',
                      'data-modal-backdrop': '',
                  }),
                  createElement(
                      'div',
                      {ref: panelRef, id: 'panel'},
                      createElement('button', {id: 'first', type: 'button'}, 'first'),
                      createElement('button', {id: 'last', type: 'button'}, 'last'),
                  ),
              )
            : null,
    )
}

describe('useModalFocus', () => {
    it('inerts background, keeps scrim clickable, traps Tab, closes on Escape and restores focus', async () => {
        const container = window.document.createElement('div')
        window.document.body.appendChild(container)
        const root = createRoot(container)
        await act(async () => root.render(createElement(Harness, {open: false})))

        const trigger = window.document.getElementById('trigger') as HTMLButtonElement
        trigger.focus()

        await act(async () => root.render(createElement(Harness, {open: true})))
        const background = window.document.getElementById('background')!
        const scrim = window.document.getElementById('scrim')!
        assert.equal(background.inert, true)
        assert.equal(scrim.inert, false)
        assert.equal(window.document.activeElement?.id, 'first')

        const last = window.document.getElementById('last') as HTMLButtonElement
        last.focus()
        window.document.dispatchEvent(
            new window.KeyboardEvent('keydown', {key: 'Tab', bubbles: true}),
        )
        assert.equal(window.document.activeElement?.id, 'first')

        window.document.dispatchEvent(
            new window.KeyboardEvent('keydown', {key: 'Escape', bubbles: true}),
        )
        assert.equal(closed, 1)

        await act(async () => root.render(createElement(Harness, {open: false})))
        assert.equal(background.inert, false)
        assert.equal(window.document.activeElement?.id, 'trigger')

        await act(async () => root.unmount())
        container.remove()
        window.close()
    })
})
