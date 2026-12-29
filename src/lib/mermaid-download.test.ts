import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { Window } from 'happy-dom'

const window = new Window({ url: 'https://example.com/building-for-the-web/mermaid-diagrams/' })
const globals = globalThis as unknown as Record<string, unknown>
globals.window = window
globals.document = window.document
globals.HTMLElement = window.HTMLElement
globals.SVGSVGElement = window.SVGSVGElement
globals.Node = window.Node
globals.Element = window.Element
globals.ParentNode = window.ParentNode
globals.XMLSerializer = window.XMLSerializer
globals.getComputedStyle = window.getComputedStyle.bind(window)
globals.Image = window.Image
globals.Blob = window.Blob
globals.URL = window.URL
Object.defineProperty(globalThis, 'navigator', {
    value: window.navigator,
    configurable: true,
})

const {
    bakeThemeIntoSvg,
    downloadMermaidSvg,
    downloadMermaidSource,
    readMermaidSource,
    copyMermaidSource,
    mermaidSvgMarkup,
    placeMermaidExportPanel,
} = await import('./mermaid-download.ts')
const { enhanceMermaidDiagrams } = await import('../components/MermaidExportBar.tsx')
const { act } = await import('react')
globals.IS_REACT_ACT_ENVIRONMENT = true

describe('enhanceMermaidDiagrams', async () => {
    it('appends Download + Copy menus after the SVG and stays idempotent', async () => {
        const root = document.createElement('div')
        root.innerHTML = `
            <figure class="mermaid-diagram" style="--pele-bg:#fff;--pele-fg:#111">
                <svg class="pele" xmlns="http://www.w3.org/2000/svg" width="100" height="40" viewBox="0 0 100 40"></svg>
            </figure>
        `
        document.body.append(root)

        let dispose = () => {}
        await act(async () => { dispose = enhanceMermaidDiagrams(root) })
        const figure = root.querySelector('figure.mermaid-diagram')
        assert.ok(figure)
        assert.equal(figure.firstElementChild?.localName, 'svg')
        const bar = figure.querySelector('.mermaid-download-bar')
        assert.ok(bar)
        assert.equal(bar.getAttribute('role'), 'group')
        const triggers = [...bar.querySelectorAll('button.mermaid-download')]
        assert.equal(triggers.length, 2)
        assert.deepEqual(
            triggers.map((button) => button.getAttribute('aria-label')),
            ['Download diagram', 'Copy diagram'],
        )
        assert.deepEqual(
            [...bar.querySelectorAll('.mermaid-export-menu')].map(
                (menu) => menu.getAttribute('data-menu'),
            ),
            ['download', 'copy'],
        )
        assert.deepEqual(
            [...bar.querySelectorAll('[data-menu="download"] .mermaid-export-item')].map(
                (item) => item.getAttribute('aria-label'),
            ),
            ['Download diagram as PNG', 'Download diagram as SVG'],
        )
        assert.deepEqual(
            [...bar.querySelectorAll('[data-menu="copy"] .mermaid-export-item')].map(
                (item) => item.getAttribute('aria-label'),
            ),
            [
                'Copy diagram SVG to clipboard',
                'Copy diagram PNG to clipboard',
            ],
        )
        assert.equal(figure.lastElementChild, bar)

        await act(async () => { enhanceMermaidDiagrams(root) })
        assert.equal(figure.querySelectorAll('.mermaid-download-bar').length, 1)
        assert.equal(figure.querySelectorAll('button.mermaid-download').length, 2)

        dispose()
        assert.equal(figure.querySelectorAll('.mermaid-download-bar').length, 0)
        root.remove()
    })

    it('adds .mmd + Mermaid copy items when figure carries source JSON', async () => {
        const root = document.createElement('div')
        root.innerHTML = `
            <figure class="mermaid-diagram">
                <svg class="pele" xmlns="http://www.w3.org/2000/svg" width="40" height="20" viewBox="0 0 40 20"></svg>
                <script type="application/json" class="mermaid-source">"flowchart LR\\n  A --> B"</script>
            </figure>
        `
        document.body.append(root)

        await act(async () => { enhanceMermaidDiagrams(root) })
        const figure = root.querySelector('figure.mermaid-diagram')
        assert.ok(figure)
        assert.equal(figure.firstElementChild?.localName, 'svg')
        assert.equal(readMermaidSource(figure), 'flowchart LR\n  A --> B')
        assert.equal(figure.querySelectorAll('button.mermaid-download').length, 2)
        assert.deepEqual(
            [...figure.querySelectorAll('[data-menu="download"] .mermaid-export-item')].map(
                (item) => item.getAttribute('aria-label'),
            ),
            [
                'Download diagram as PNG',
                'Download diagram as SVG',
                'Download Mermaid source',
            ],
        )
        assert.deepEqual(
            [...figure.querySelectorAll('[data-menu="copy"] .mermaid-export-item')].map(
                (item) => item.getAttribute('aria-label'),
            ),
            [
                'Copy Mermaid source to clipboard',
                'Copy diagram SVG to clipboard',
                'Copy diagram PNG to clipboard',
            ],
        )
        root.remove()
    })

    it('skips figures without an SVG child', async () => {
        const root = document.createElement('div')
        root.innerHTML = `<figure class="mermaid-diagram"><pre>broken</pre></figure>`
        await act(async () => { enhanceMermaidDiagrams(root) })
        assert.equal(root.querySelectorAll('button.mermaid-download').length, 0)
    })

    it('catches synchronous export throws in the menu click handler', async () => {
        const root = document.createElement('div')
        root.innerHTML = `
            <figure class="mermaid-diagram">
                <svg class="pele" xmlns="http://www.w3.org/2000/svg" width="40" height="20" viewBox="0 0 40 20"></svg>
            </figure>
        `
        document.body.append(root)
        let dispose = () => {}
        await act(async () => { dispose = enhanceMermaidDiagrams(root) })
        const figure = root.querySelector('figure.mermaid-diagram')
        assert.ok(figure)
        figure.querySelector('svg')?.remove()
        const trigger = figure.querySelector<HTMLButtonElement>(
            '[data-menu="download"] > button.mermaid-download',
        )
        const item = figure.querySelector<HTMLButtonElement>(
            '[data-menu="download"] .mermaid-export-item[aria-label="Download diagram as SVG"]',
        )
        assert.ok(trigger && item)

        const originalError = console.error
        const originalSetTimeout = window.setTimeout
        const errors: unknown[][] = []
        console.error = (...args: unknown[]) => {
            errors.push(args)
        }
        window.setTimeout = (() => 0) as typeof window.setTimeout
        const panel = figure.querySelector<HTMLElement>('[data-menu="download"] .mermaid-export-panel')
        if (panel) panel.hidePopover = () => {}
        try {
            item.click()
            await act(async () => {})
            assert.equal(trigger.getAttribute('aria-invalid'), 'true')
            assert.ok(errors.length >= 1)
        } finally {
            console.error = originalError
            window.setTimeout = originalSetTimeout
            dispose()
            root.remove()
        }
    })

    it('opens menus with position:fixed so overflow ancestors cannot clip them', async () => {
        const root = document.createElement('div')
        root.innerHTML = `
            <figure class="mermaid-diagram" style="overflow-x:auto;height:80px">
                <svg class="pele" xmlns="http://www.w3.org/2000/svg" width="40" height="20" viewBox="0 0 40 20"></svg>
            </figure>
        `
        document.body.append(root)

        await act(async () => { enhanceMermaidDiagrams(root) })
        const trigger = root.querySelector<HTMLButtonElement>(
            '[data-menu="download"] > button.mermaid-download',
        )
        const panel = root.querySelector<HTMLElement>(
            '[data-menu="download"] > .mermaid-export-panel',
        )
        assert.ok(trigger)
        assert.ok(panel)
        assert.equal(panel.getAttribute('popover'), 'auto')
        assert.equal(trigger.getAttribute('popovertarget'), panel.id)

        const toggle = (type: string, newState: string) => {
            const event = new window.Event(type)
            Object.assign(event, { newState })
            panel.dispatchEvent(event as unknown as Event)
        }
        await act(async () => {
            toggle('beforetoggle', 'open')
            toggle('toggle', 'open')
        })
        assert.equal(trigger.getAttribute('aria-expanded'), 'true')
        assert.ok(panel.style.top)
        assert.ok(panel.style.left)

        await act(async () => toggle('toggle', 'closed'))
        assert.equal(trigger.getAttribute('aria-expanded'), 'false')

        root.remove()
    })
})

describe('placeMermaidExportPanel', () => {
    it('pins the panel in the viewport', () => {
        const trigger = document.createElement('button')
        trigger.style.position = 'fixed'
        trigger.style.top = '40px'
        trigger.style.left = '40px'
        trigger.style.width = '80px'
        trigger.style.height = '32px'
        const panel = document.createElement('div')
        panel.style.width = '120px'
        panel.style.height = '90px'
        document.body.append(trigger, panel)

        placeMermaidExportPanel(trigger, panel)
        assert.ok(panel.style.top)
        assert.ok(panel.style.left)

        trigger.remove()
        panel.remove()
    })
})

describe('bakeThemeIntoSvg', () => {
    it('resets a zoomed viewBox and bakes current --pele-* values', () => {
        const figure = document.createElement('figure')
        figure.className = 'mermaid-diagram'
        figure.style.setProperty('--pele-bg', 'rgb(18, 18, 18)')
        figure.style.setProperty('--pele-fg', 'rgb(240, 240, 240)')
        figure.style.setProperty('--pele-accent', 'rgb(90, 140, 220)')

        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
        svg.setAttribute('class', 'pele')
        svg.setAttribute('width', '200')
        svg.setAttribute('height', '80')
        svg.setAttribute('viewBox', '40 10 50 20')
        svg.style.cursor = 'grab'
        figure.append(svg)
        document.body.append(figure)

        const baked = bakeThemeIntoSvg(svg, figure)
        assert.equal(baked.getAttribute('viewBox'), '0 0 200 80')
        assert.equal(baked.style.cursor, '')
        assert.equal(baked.style.getPropertyValue('--pele-bg'), 'rgb(18, 18, 18)')
        assert.equal(baked.style.getPropertyValue('--pele-fg'), 'rgb(240, 240, 240)')
        assert.equal(baked.style.getPropertyValue('--pele-accent'), 'rgb(90, 140, 220)')

        figure.remove()
    })
})

describe('downloadMermaidSvg', () => {
    it('throws when the figure has no SVG', () => {
        const figure = document.createElement('figure')
        assert.throws(() => downloadMermaidSvg(figure), /No Mermaid SVG/)
    })
})

describe('downloadMermaidSource', () => {
    it('downloads a trailing-newline .mmd blob', () => {
        const clicks: Array<{href: string; download: string}> = []
        const originalCreate = document.createElement.bind(document)
        document.createElement = ((tag: string) => {
            const el = originalCreate(tag)
            if (tag === 'a') {
                el.click = () => {
                    clicks.push({
                        href: el.getAttribute('href') ?? '',
                        download: el.getAttribute('download') ?? '',
                    })
                }
            }
            return el
        }) as typeof document.createElement

        try {
            downloadMermaidSource('flowchart LR\n  A --> B', 2)
            assert.equal(clicks.length, 1)
            assert.equal(clicks[0]?.download, 'mermaid-diagram-3.mmd')
            assert.ok(clicks[0]?.href.startsWith('blob:'))
        } finally {
            document.createElement = originalCreate
        }
    })
})

describe('copyMermaidSource', () => {
    it('writes Mermaid text via clipboard.writeText fallback', async () => {
        const writes: string[] = []
        Object.defineProperty(globalThis, 'navigator', {
            value: {
                clipboard: {
                    writeText: async (text: string) => {
                        writes.push(text)
                    },
                },
            },
            configurable: true,
        })

        await copyMermaidSource('sequenceDiagram\n  A->>B: hi')
        assert.deepEqual(writes, ['sequenceDiagram\n  A->>B: hi'])
    })
})

describe('mermaidSvgMarkup', () => {
    it('returns serialized themed SVG markup', () => {
        const figure = document.createElement('figure')
        figure.className = 'mermaid-diagram'
        figure.style.setProperty('--pele-bg', '#fff')
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
        svg.setAttribute('class', 'pele')
        svg.setAttribute('width', '40')
        svg.setAttribute('height', '20')
        svg.setAttribute('viewBox', '0 0 40 20')
        figure.append(svg)
        document.body.append(figure)

        const markup = mermaidSvgMarkup(figure)
        assert.match(markup, /<svg[\s\S]*\/?>/)
        assert.match(markup, /--pele-bg:\s*#fff/)

        figure.remove()
    })
})
