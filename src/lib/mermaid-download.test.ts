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

const {
    enhanceMermaidDiagrams,
    bakeThemeIntoSvg,
    downloadMermaidSvg,
} = await import('./mermaid-download.ts')

describe('enhanceMermaidDiagrams', () => {
    it('appends a download control after the SVG and stays idempotent', () => {
        const root = document.createElement('div')
        root.innerHTML = `
            <figure class="mermaid-diagram" style="--pele-bg:#fff;--pele-fg:#111">
                <svg class="pele" xmlns="http://www.w3.org/2000/svg" width="100" height="40" viewBox="0 0 100 40"></svg>
            </figure>
        `
        document.body.append(root)

        const dispose = enhanceMermaidDiagrams(root)
        const figure = root.querySelector('figure.mermaid-diagram')
        assert.ok(figure)
        assert.equal(figure.firstElementChild?.localName, 'svg')
        const button = figure.querySelector('button.mermaid-download')
        assert.ok(button)
        assert.equal(button.getAttribute('aria-label'), 'Download diagram as PNG')
        assert.equal(figure.lastElementChild, button)

        enhanceMermaidDiagrams(root)
        assert.equal(figure.querySelectorAll('button.mermaid-download').length, 1)

        dispose()
        assert.equal(figure.querySelectorAll('button.mermaid-download').length, 0)
        root.remove()
    })

    it('skips figures without an SVG child', () => {
        const root = document.createElement('div')
        root.innerHTML = `<figure class="mermaid-diagram"><pre>broken</pre></figure>`
        enhanceMermaidDiagrams(root)
        assert.equal(root.querySelectorAll('button.mermaid-download').length, 0)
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
