/**
 * Client enhancement + export helpers for Pele Mermaid figures.
 *
 * Theme choice: export uses the **current** light/dark `--pele-*` colors
 * (resolved at click time), with a solid `--pele-bg` canvas fill so the PNG
 * stays readable when pasted onto slides or chat. Defaults in Pele's
 * `var(--pele-*, fallback)` only apply if a variable is unset.
 *
 * Pan/zoom: article controls are appended after the SVG (normal flow, not
 * overlaid) so Pele `enableZoom`'s `firstElementChild` lookup still finds the
 * diagram and top-right zoom controls stay free.
 */

import { triggerDownload } from './download'

export { triggerDownload }

const THEME_VARS = [
    '--pele-bg',
    '--pele-fg',
    '--pele-muted',
    '--pele-line',
    '--pele-surface',
    '--pele-surface-alt',
    '--pele-border',
    '--pele-accent',
    '--pele-font',
    '--pele-font-mono',
    '--pele-radius',
    '--pele-fg-on-light',
    '--pele-fg-on-dark',
] as const

/**
 * Pin a menu panel with `position: fixed` so ancestor `overflow` (e.g.
 * `.mermaid-diagram { overflow-x: auto }`) cannot clip it. Flips above the
 * trigger when there is not enough room below the viewport.
 */
export function placeMermaidExportPanel(
    trigger: HTMLElement,
    panel: HTMLElement,
): void {
    const triggerRect = trigger.getBoundingClientRect()
    const panelRect = panel.getBoundingClientRect()
    const gap = 4
    const margin = 8

    let top = triggerRect.bottom + gap
    if (
        top + panelRect.height > window.innerHeight - margin
        && triggerRect.top - gap - panelRect.height >= margin
    ) {
        top = triggerRect.top - gap - panelRect.height
    }

    let left = triggerRect.right - panelRect.width
    left = Math.max(
        margin,
        Math.min(left, window.innerWidth - panelRect.width - margin),
    )

    panel.style.top = `${Math.round(top)}px`
    panel.style.left = `${Math.round(left)}px`
}

function requireDiagramSvg(figure: HTMLElement): SVGSVGElement {
    const svg = figure.querySelector(':scope > svg.pele, :scope > svg')
    if (!(svg instanceof SVGSVGElement)) {
        throw new Error('No Mermaid SVG found')
    }
    return svg
}

function peleBackground(figure: HTMLElement): string {
    return getComputedStyle(figure).getPropertyValue('--pele-bg').trim() || '#ffffff'
}

/** Rasterize the diagram in `figure` and trigger a file download. */
export async function downloadMermaidPng(
    figure: HTMLElement,
    index = 0,
): Promise<void> {
    const prepared = bakeThemeIntoSvg(requireDiagramSvg(figure), figure)
    const blob = await svgToPngBlob(prepared, {
        background: peleBackground(figure),
        scale: 2,
    })
    triggerDownload(blob, `mermaid-diagram-${index + 1}.png`)
}

/** Download the diagram as a standalone themed SVG. */
export function downloadMermaidSvg(figure: HTMLElement, index = 0): void {
    const blob = mermaidSvgBlob(figure)
    triggerDownload(blob, `mermaid-diagram-${index + 1}.svg`)
}

/** Download Mermaid source as a `.mmd` text file. */
export function downloadMermaidSource(source: string, index = 0): void {
    const text = source.endsWith('\n') ? source : `${source}\n`
    const blob = new Blob([text], {type: 'text/plain;charset=utf-8'})
    triggerDownload(blob, `mermaid-diagram-${index + 1}.mmd`)
}

/**
 * Read build-time Mermaid source from a docs figure
 * (`script.mermaid-source[type=application/json]`).
 */
export function readMermaidSource(figure: HTMLElement): string | null {
    const script = figure.querySelector(
        ':scope > script.mermaid-source[type="application/json"]',
    )
    // Avoid `instanceof HTMLScriptElement` -- happy-dom tests may omit that global.
    if (!(script instanceof Element) || script.tagName !== 'SCRIPT') return null
    const raw = script.textContent?.trim()
    if (!raw) return null
    try {
        const value: unknown = JSON.parse(raw)
        return typeof value === 'string' && value.length > 0 ? value : null
    } catch {
        return null
    }
}

/** Copy Mermaid diagram source text to the clipboard. */
export async function copyMermaidSource(source: string): Promise<void> {
    await writeClipboard(
        {'text/plain': new Blob([source], {type: 'text/plain'})},
        source,
    )
}

/** Copy a themed SVG (markup) to the clipboard. */
export async function copyMermaidSvg(figure: HTMLElement): Promise<void> {
    const markup = mermaidSvgMarkup(figure)
    await writeClipboard({
        'image/svg+xml': new Blob([markup], {type: 'image/svg+xml'}),
        'text/plain': new Blob([markup], {type: 'text/plain'}),
    }, markup)
}

/** Copy a raster PNG of the diagram to the clipboard. */
export async function copyMermaidPng(figure: HTMLElement): Promise<void> {
    const prepared = bakeThemeIntoSvg(requireDiagramSvg(figure), figure)
    const blob = await svgToPngBlob(prepared, {
        background: peleBackground(figure),
        scale: 2,
    })
    await writeClipboard({'image/png': blob})
}

/** Serialize a themed standalone SVG for the figure. */
export function mermaidSvgMarkup(figure: HTMLElement): string {
    const prepared = bakeThemeIntoSvg(requireDiagramSvg(figure), figure)
    return new XMLSerializer().serializeToString(prepared)
}

export function mermaidSvgBlob(figure: HTMLElement): Blob {
    return new Blob([mermaidSvgMarkup(figure)], {
        type: 'image/svg+xml;charset=utf-8',
    })
}

/**
 * Clone `svg`, reset zoomed viewBox to natural size, and bake current
 * `--pele-*` values so the standalone SVG keeps the active theme.
 */
export function bakeThemeIntoSvg(
    svg: SVGSVGElement,
    themeSource: Element,
): SVGSVGElement {
    const clone = svg.cloneNode(true) as SVGSVGElement
    const width = naturalSize(svg, 'width')
    const height = naturalSize(svg, 'height')

    if (width > 0 && height > 0) {
        clone.setAttribute('width', String(width))
        clone.setAttribute('height', String(height))
        clone.setAttribute('viewBox', `0 0 ${width} ${height}`)
    }

    clone.removeAttribute('tabindex')
    clone.style.cursor = ''
    clone.style.userSelect = ''
    clone.style.touchAction = ''
    clone.style.maxWidth = 'none'
    clone.style.margin = ''
    clone.style.display = ''
    clone.style.width = ''
    clone.style.height = ''

    if (!clone.getAttribute('xmlns')) {
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    }

    const computed = getComputedStyle(themeSource)
    for (const name of THEME_VARS) {
        const value = computed.getPropertyValue(name).trim()
        if (value) clone.style.setProperty(name, value)
    }

    // Series palette tokens when present (pie, gitGraph, …).
    for (let i = 1; i <= 8; i += 1) {
        const name = `--pele-series-${i}`
        const value = computed.getPropertyValue(name).trim()
        if (value) clone.style.setProperty(name, value)
    }

    return clone
}

export async function svgToPngBlob(
    svg: SVGSVGElement,
    options: { background?: string; scale?: number } = {},
): Promise<Blob> {
    const scale = options.scale ?? 2
    const width = naturalSize(svg, 'width')
    const height = naturalSize(svg, 'height')
    if (width <= 0 || height <= 0) {
        throw new Error('SVG has no size')
    }

    const serializer = new XMLSerializer()
    const markup = serializer.serializeToString(svg)
    const blob = new Blob([markup], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)

    try {
        const image = await loadImage(url)
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.ceil(width * scale))
        canvas.height = Math.max(1, Math.ceil(height * scale))
        const context = canvas.getContext('2d')
        if (!context) throw new Error('Canvas 2D unavailable')

        if (options.background) {
            context.fillStyle = options.background
            context.fillRect(0, 0, canvas.width, canvas.height)
        }

        context.setTransform(scale, 0, 0, scale, 0, 0)
        context.drawImage(image, 0, 0, width, height)

        const png = await canvasToBlob(canvas, 'image/png')
        if (!png) throw new Error('PNG encode failed')
        return png
    } finally {
        URL.revokeObjectURL(url)
    }
}

// ------------------------------------------------------------------
// Internals
// ------------------------------------------------------------------

async function writeClipboard(
    items: Record<string, Blob>,
    textFallback?: string,
): Promise<void> {
    const clipboard = navigator.clipboard
    if (!clipboard) {
        throw new Error('Clipboard unavailable')
    }

    if (typeof ClipboardItem !== 'undefined' && typeof clipboard.write === 'function') {
        try {
            // Some engines want Promise<Blob> values; Blob also works in Chromium.
            const payload: Record<string, Blob | Promise<Blob>> = {}
            for (const [type, blob] of Object.entries(items)) {
                payload[type] = blob
            }
            await clipboard.write([new ClipboardItem(payload)])
            return
        } catch {
            // Fall through to text when image MIME types are rejected.
        }
    }

    if (textFallback !== undefined && typeof clipboard.writeText === 'function') {
        await clipboard.writeText(textFallback)
        return
    }

    throw new Error('Clipboard write failed')
}

function naturalSize(svg: SVGSVGElement, axis: 'width' | 'height'): number {
    const attr = Number(svg.getAttribute(axis))
    if (Number.isFinite(attr) && attr > 0) return attr

    const viewBox = svg.viewBox?.baseVal
    if (viewBox && axis === 'width' && viewBox.width > 0) return viewBox.width
    if (viewBox && axis === 'height' && viewBox.height > 0) return viewBox.height

    return 0
}

function loadImage(url: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const image = new Image()
        image.onload = () => resolve(image)
        image.onerror = () => reject(new Error('Failed to decode SVG for PNG export'))
        image.src = url
    })
}

function canvasToBlob(
    canvas: HTMLCanvasElement,
    type: string,
): Promise<Blob | null> {
    return new Promise((resolve) => {
        canvas.toBlob((blob) => resolve(blob), type)
    })
}
