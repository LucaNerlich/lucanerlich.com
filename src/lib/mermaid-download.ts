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

const ENHANCED = 'data-mermaid-download'
const BAR_CLASS = 'mermaid-download-bar'
const MENU_CLASS = 'mermaid-export-menu'
const TRIGGER_CLASS = 'mermaid-download'
const PANEL_CLASS = 'mermaid-export-panel'
const ITEM_CLASS = 'mermaid-export-item'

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

const COPY_ICON =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>'

const CHEVRON_ICON =
    '<svg class="mermaid-export-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6"/></svg>'

type ExportAction = {
    label: string
    ariaLabel: string
    run: (figure: HTMLElement, index: number) => void | Promise<void>
}

type ExportMenu = {
    id: string
    label: string
    ariaLabel: string
    icon: string
    items: ExportAction[]
}

/** One bar with Download + Copy menus (not a flat row of format buttons). */
function articleMenus(figure: HTMLElement): ExportMenu[] {
    const source = readMermaidSource(figure)

    const downloadItems: ExportAction[] = [
        {
            label: 'PNG',
            ariaLabel: 'Download diagram as PNG',
            run: (target, index) => downloadMermaidPng(target, index),
        },
        {
            label: 'SVG',
            ariaLabel: 'Download diagram as SVG',
            run: (target, index) => downloadMermaidSvg(target, index),
        },
    ]
    if (source !== null) {
        downloadItems.push({
            label: '.mmd',
            ariaLabel: 'Download Mermaid source',
            run: (_target, index) => downloadMermaidSource(source, index),
        })
    }

    const copyItems: ExportAction[] = []
    if (source !== null) {
        copyItems.push({
            label: 'Mermaid',
            ariaLabel: 'Copy Mermaid source to clipboard',
            run: async () => {
                await copyMermaidSource(source)
            },
        })
    }
    copyItems.push(
        {
            label: 'SVG',
            ariaLabel: 'Copy diagram SVG to clipboard',
            run: (target) => copyMermaidSvg(target),
        },
        {
            label: 'PNG',
            ariaLabel: 'Copy diagram PNG to clipboard',
            run: (target) => copyMermaidPng(target),
        },
    )

    return [
        {
            id: 'download',
            label: 'Download',
            ariaLabel: 'Download diagram',
            icon: DOWNLOAD_ICON,
            items: downloadItems,
        },
        {
            id: 'copy',
            label: 'Copy',
            ariaLabel: 'Copy diagram',
            icon: COPY_ICON,
            items: copyItems,
        },
    ]
}

/**
 * Pin a menu panel with `position: fixed` so ancestor `overflow` (e.g.
 * `.mermaid-diagram { overflow-x: auto }`) cannot clip it. Flips above the
 * trigger when there is not enough room below the viewport.
 */
export function placeMermaidExportPanel(
    trigger: HTMLElement,
    panel: HTMLElement,
): void {
    panel.style.position = 'fixed'
    panel.style.right = 'auto'
    panel.style.bottom = 'auto'
    panel.style.zIndex = '1000'

    // Measure after making the panel layout-visible (caller removes `hidden`).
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

/** Clear inline placement set by `placeMermaidExportPanel`. */
export function clearMermaidExportPanel(panel: HTMLElement): void {
    panel.style.position = ''
    panel.style.top = ''
    panel.style.left = ''
    panel.style.right = ''
    panel.style.bottom = ''
    panel.style.zIndex = ''
}

function setMenuOpen(
    menu: HTMLElement,
    trigger: HTMLButtonElement,
    panel: HTMLElement,
    open: boolean,
): void {
    menu.classList.toggle('is-open', open)
    trigger.setAttribute('aria-expanded', open ? 'true' : 'false')
    if (open) {
        panel.removeAttribute('hidden')
        placeMermaidExportPanel(trigger, panel)
    } else {
        panel.setAttribute('hidden', '')
        clearMermaidExportPanel(panel)
    }
}

function closeMenusInBar(bar: HTMLElement, except?: HTMLElement): void {
    for (const menu of bar.querySelectorAll<HTMLElement>(`.${MENU_CLASS}`)) {
        if (except && menu === except) continue
        const trigger = menu.querySelector<HTMLButtonElement>(`.${TRIGGER_CLASS}`)
        const panel = menu.querySelector<HTMLElement>(`.${PANEL_CLASS}`)
        if (trigger && panel) setMenuOpen(menu, trigger, panel, false)
    }
}

function mountExportMenu(
    bar: HTMLElement,
    figure: HTMLElement,
    index: number,
    menuDef: ExportMenu,
): () => void {
    const doc = figure.ownerDocument
    const menu = doc.createElement('div')
    menu.className = MENU_CLASS
    menu.dataset.menu = menuDef.id

    const trigger = doc.createElement('button')
    trigger.type = 'button'
    trigger.className = TRIGGER_CLASS
    trigger.setAttribute('aria-haspopup', 'menu')
    trigger.setAttribute('aria-expanded', 'false')
    trigger.setAttribute('aria-label', menuDef.ariaLabel)
    trigger.title = menuDef.label
    trigger.innerHTML = `${menuDef.icon}<span class="mermaid-download-label">${menuDef.label}</span>${CHEVRON_ICON}`

    const panel = doc.createElement('div')
    panel.className = PANEL_CLASS
    panel.setAttribute('role', 'menu')
    panel.setAttribute('aria-label', menuDef.ariaLabel)
    panel.setAttribute('hidden', '')

    const itemCleanups: Array<() => void> = []
    for (const action of menuDef.items) {
        const item = doc.createElement('button')
        item.type = 'button'
        item.className = ITEM_CLASS
        item.setAttribute('role', 'menuitem')
        item.setAttribute('aria-label', action.ariaLabel)
        item.textContent = action.label

        const onItemClick = (event: Event) => {
            event.preventDefault()
            event.stopPropagation()
            setMenuOpen(menu, trigger, panel, false)
            void Promise.resolve(action.run(figure, index)).catch((error) => {
                console.error('[mermaid-download]', error)
                trigger.setAttribute('aria-invalid', 'true')
                window.setTimeout(() => trigger.removeAttribute('aria-invalid'), 2000)
            })
        }

        item.addEventListener('click', onItemClick)
        panel.append(item)
        itemCleanups.push(() => {
            item.removeEventListener('click', onItemClick)
            item.remove()
        })
    }

    const onTriggerClick = (event: Event) => {
        event.preventDefault()
        event.stopPropagation()
        const willOpen = trigger.getAttribute('aria-expanded') !== 'true'
        closeMenusInBar(bar, menu)
        setMenuOpen(menu, trigger, panel, willOpen)
    }

    trigger.addEventListener('click', onTriggerClick)
    menu.append(trigger, panel)
    bar.append(menu)

    return () => {
        trigger.removeEventListener('click', onTriggerClick)
        for (const dispose of itemCleanups) dispose()
        menu.remove()
    }
}

// ------------------------------------------------------------------
// Public API
// ------------------------------------------------------------------

/**
 * Find `.mermaid-diagram` figures under `root` and attach export controls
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

        const bar = figure.ownerDocument.createElement('div')
        bar.className = BAR_CLASS
        bar.setAttribute('role', 'group')
        bar.setAttribute('aria-label', 'Diagram export')

        const menuCleanups = articleMenus(figure).map((menuDef) =>
            mountExportMenu(bar, figure, index, menuDef),
        )

        const onDocumentPointer = (event: Event) => {
            const target = event.target
            if (!(target instanceof Node) || bar.contains(target)) return
            closeMenusInBar(bar)
        }
        const onDocumentKeydown = (event: Event) => {
            if (!(event instanceof KeyboardEvent) || event.key !== 'Escape') return
            closeMenusInBar(bar)
        }
        // Fixed panels track the viewport; close on scroll/resize so they
        // never float detached from the trigger after layout moves.
        const onViewportChange = () => closeMenusInBar(bar)
        figure.ownerDocument.addEventListener('pointerdown', onDocumentPointer)
        figure.ownerDocument.addEventListener('keydown', onDocumentKeydown)
        figure.ownerDocument.defaultView?.addEventListener('resize', onViewportChange)
        figure.ownerDocument.addEventListener('scroll', onViewportChange, true)

        // After the SVG (and optional source script) so Pele zoom still
        // sees svg as firstElementChild.
        figure.append(bar)

        cleanups.push(() => {
            figure.ownerDocument.removeEventListener('pointerdown', onDocumentPointer)
            figure.ownerDocument.removeEventListener('keydown', onDocumentKeydown)
            figure.ownerDocument.defaultView?.removeEventListener('resize', onViewportChange)
            figure.ownerDocument.removeEventListener('scroll', onViewportChange, true)
            for (const dispose of menuCleanups) dispose()
            bar.remove()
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
