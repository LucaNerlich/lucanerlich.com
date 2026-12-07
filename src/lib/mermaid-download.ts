/**
 * Client enhancement: "Download as PNG" for Pele Mermaid figures.
 *
 * Theme choice: export uses the **current** light/dark `--pele-*` colors
 * (resolved at click time), with a solid `--pele-bg` canvas fill so the PNG
 * stays readable when pasted onto slides or chat. Defaults in Pele's
 * `var(--pele-*, fallback)` only apply if a variable is unset.
 *
 * Pan/zoom: the control is appended after the SVG (normal flow, not overlaid)
 * so Pele `enableZoom`'s `firstElementChild` lookup still finds the diagram and
 * top-right zoom controls stay free.
 */

const ENHANCED = 'data-mermaid-download'
const BUTTON_CLASS = 'mermaid-download'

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

const DOWNLOAD_ICON =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>'

// ------------------------------------------------------------------
// Public API
// ------------------------------------------------------------------

/**
 * Find `.mermaid-diagram` figures under `root` and attach a download control
 * to each. Idempotent. Returns a disposer that removes the controls.
 */
export function enhanceMermaidDiagrams(root: ParentNode): () => void {
    const figures = root.querySelectorAll<HTMLElement>('figure.mermaid-diagram')
    const cleanups: Array<() => void> = []

    figures.forEach((figure, index) => {
        if (figure.hasAttribute(ENHANCED)) return
        const svg = figure.querySelector(':scope > svg.pele, :scope > svg')
        if (!(svg instanceof SVGSVGElement)) return

        figure.setAttribute(ENHANCED, '')
        if (getComputedStyle(figure).position === 'static') {
            figure.style.position = 'relative'
        }

        const button = figure.ownerDocument.createElement('button')
        button.type = 'button'
        button.className = BUTTON_CLASS
        button.setAttribute('aria-label', 'Download diagram as PNG')
        button.title = 'Download as PNG'
        button.innerHTML = `${DOWNLOAD_ICON}<span class="mermaid-download-label">PNG</span>`

        const onClick = (event: Event) => {
            event.preventDefault()
            event.stopPropagation()
            void downloadMermaidPng(figure, index).catch((error) => {
                console.error('[mermaid-download]', error)
                button.setAttribute('aria-invalid', 'true')
                window.setTimeout(() => button.removeAttribute('aria-invalid'), 2000)
            })
        }

        button.addEventListener('click', onClick)
        // After the SVG so Pele zoom still sees svg as firstElementChild.
        figure.append(button)

        cleanups.push(() => {
            button.removeEventListener('click', onClick)
            button.remove()
            figure.removeAttribute(ENHANCED)
        })
    })

    return () => {
        for (const dispose of cleanups) dispose()
    }
}

function requireDiagramSvg(figure: HTMLElement): SVGSVGElement {
    const svg = figure.querySelector(':scope > svg.pele, :scope > svg')
    if (!(svg instanceof SVGSVGElement)) {
        throw new Error('No Mermaid SVG found')
    }
    return svg
}

/** Rasterize the diagram in `figure` and trigger a file download. */
export async function downloadMermaidPng(
    figure: HTMLElement,
    index = 0,
): Promise<void> {
    const prepared = bakeThemeIntoSvg(requireDiagramSvg(figure), figure)
    const background =
        getComputedStyle(figure).getPropertyValue('--pele-bg').trim() || '#ffffff'
    const blob = await svgToPngBlob(prepared, { background, scale: 2 })
    const filename = `mermaid-diagram-${index + 1}.png`
    triggerDownload(blob, filename)
}

/** Download the diagram as a standalone themed SVG. */
export function downloadMermaidSvg(figure: HTMLElement, index = 0): void {
    const prepared = bakeThemeIntoSvg(requireDiagramSvg(figure), figure)
    const markup = new XMLSerializer().serializeToString(prepared)
    const blob = new Blob([markup], {type: 'image/svg+xml;charset=utf-8'})
    triggerDownload(blob, `mermaid-diagram-${index + 1}.svg`)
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

export function triggerDownload(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = filename
    anchor.rel = 'noopener'
    anchor.click()
    // Defer revoke so the browser can start the download.
    window.setTimeout(() => URL.revokeObjectURL(url), 0)
}

// ------------------------------------------------------------------
// Internals
// ------------------------------------------------------------------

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
