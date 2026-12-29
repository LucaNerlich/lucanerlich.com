import {Window} from 'happy-dom'

const DOM_GLOBALS = [
    'document', 'HTMLElement', 'HTMLInputElement', 'SVGSVGElement', 'Node', 'Element',
    'ParentNode', 'Event', 'KeyboardEvent', 'DOMParser', 'XMLSerializer', 'Image',
] as const

/** Install a happy-dom window as the global DOM for a test file. */
export function installDom(url = 'https://example.com/'): Window {
    const window = new Window({url})
    const globals = globalThis as unknown as Record<string, unknown>
    globals.window = window
    for (const key of DOM_GLOBALS) globals[key] = window[key]
    globals.getComputedStyle = window.getComputedStyle.bind(window)
    globals.IS_REACT_ACT_ENVIRONMENT = true
    Object.defineProperty(globalThis, 'navigator', {value: window.navigator, configurable: true})
    return window
}
