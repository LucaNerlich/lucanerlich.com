import {useEffect, useEffectEvent, useRef, useState} from 'react'
import type {ReactNode} from 'react'
import type {Mounted} from 'pele'
import {
    copyMermaidPng,
    copyMermaidSource,
    copyMermaidSvg,
    downloadMermaidPng,
    downloadMermaidSource,
    downloadMermaidSvg,
} from '../../../lib/mermaid-download'
import {peleArchitectureIcon} from '../../../lib/pele-architecture-icons'
import {parseErrorInfo, type ParseErrorInfo} from '../_lib/parseError'
import styles from '../mermaid-playground.module.css'

export type DiagramThemeMode = 'auto' | 'light' | 'dark'

type PreviewPaneProps = {
    source: string
    diagramTheme?: DiagramThemeMode
    onDownloadError?: (message: string) => void
    onCopyStatus?: (message: string | null) => void
    onParseError?: (info: ParseErrorInfo | null) => void
}

const LIGHT_THEME: Record<string, string> = {
    '--pele-bg': '#f7f7f5',
    '--pele-fg': '#1c1c1a',
    '--pele-muted': '#5c5c57',
    '--pele-line': '#5c5c57',
    '--pele-surface': '#ebebe6',
    '--pele-surface-alt': '#ffffff',
    '--pele-border': '#c8c8c0',
    '--pele-accent': '#2f6fed',
}

const DARK_THEME: Record<string, string> = {
    '--pele-bg': '#161615',
    '--pele-fg': '#f2f2ee',
    '--pele-muted': '#a3a39a',
    '--pele-line': '#a3a39a',
    '--pele-surface': '#242422',
    '--pele-surface-alt': '#1c1c1a',
    '--pele-border': '#3a3a36',
    '--pele-accent': '#6b9bff',
}

function applyThemeVars(
    figure: HTMLElement,
    mode: DiagramThemeMode,
): void {
    const clear = () => {
        for (const key of Object.keys(LIGHT_THEME)) {
            figure.style.removeProperty(key)
        }
    }
    if (mode === 'auto') {
        clear()
        return
    }
    const vars = mode === 'light' ? LIGHT_THEME : DARK_THEME
    for (const [key, value] of Object.entries(vars)) {
        figure.style.setProperty(key, value)
    }
}

export default function PreviewPane({
    source,
    diagramTheme = 'auto',
    onDownloadError,
    onCopyStatus,
    onParseError,
}: PreviewPaneProps): ReactNode {
    const figureRef = useRef<HTMLElement>(null)
    const mountedRef = useRef<Mounted | null>(null)
    const [ready, setReady] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [busy, setBusy] = useState<string | null>(null)
    const [zoomLabel, setZoomLabel] = useState('—')

    const reportError = useEffectEvent((info: ParseErrorInfo | null) => {
        onParseError?.(info)
        setError(info?.message ?? null)
    })

    const refreshZoomLabel = useEffectEvent(() => {
        const zoom = mountedRef.current?.zoom
        if (!zoom) {
            setZoomLabel('—')
            return
        }
        setZoomLabel(`${Math.round(zoom.scale * 100)}%`)
    })

    const applySource = useEffectEvent((text: string) => {
        const mounted = mountedRef.current
        if (!mounted) return
        mounted.update(text)
        const nextError = mounted.error
        if (nextError) {
            reportError(parseErrorInfo(nextError))
            return
        }
        reportError(null)
        refreshZoomLabel()
    })

    useEffect(() => {
        const figure = figureRef.current
        if (!figure) return

        let cancelled = false

        void import('pele').then(({mount}) => {
            if (cancelled || !figureRef.current) return
            const mounted = mount(figureRef.current, source, {
                // always: diagrams that fit the pane still accept Fit/1:1/±.
                zoom: {controls: false, maxScale: 8, always: true},
                icons: peleArchitectureIcon,
                onError: (err) => {
                    reportError(parseErrorInfo(err))
                },
            })
            mountedRef.current = mounted
            setReady(true)
            if (!mounted.error) reportError(null)
            else reportError(parseErrorInfo(mounted.error))
            refreshZoomLabel()
        })

        return () => {
            cancelled = true
            mountedRef.current?.destroy()
            mountedRef.current = null
            setReady(false)
        }
    }, [])

    useEffect(() => {
        if (!ready) return
        const timer = window.setTimeout(() => applySource(source), 120)
        return () => window.clearTimeout(timer)
    }, [source, ready])

    useEffect(() => {
        const figure = figureRef.current
        if (!figure || !ready) return
        applyThemeVars(figure, diagramTheme)
        mountedRef.current?.refresh()
        refreshZoomLabel()
    }, [diagramTheme, ready])

    const withZoom = (fn: (zoom: NonNullable<Mounted['zoom']>) => void) => {
        const zoom = mountedRef.current?.zoom
        if (!zoom) return
        fn(zoom)
        refreshZoomLabel()
    }

    const exportDisabled = !ready || Boolean(error) || Boolean(busy)

    const runExport = async (
        label: string,
        action: () => void | Promise<void>,
        successMessage?: string,
    ) => {
        const figure = figureRef.current
        if (!figure && label !== 'mmd' && label !== 'copy-mermaid') return
        setBusy(label)
        onCopyStatus?.(null)
        try {
            await action()
            if (successMessage) onCopyStatus?.(successMessage)
        } catch (err) {
            const message =
                err instanceof Error ? err.message : `${label} export failed`
            onDownloadError?.(message)
        } finally {
            setBusy(null)
        }
    }

    return (
        <section className={styles.preview} aria-label="Live Mermaid preview">
            <div className={styles.previewToolbar}>
                <h2 className={styles.panelTitle}>Preview</h2>
                <div className={styles.previewControls}>
                    <div className={styles.zoomGroup} role="group" aria-label="Zoom">
                        <button
                            type="button"
                            className={styles.ghostButton}
                            disabled={!ready || Boolean(error)}
                            onClick={() =>
                                withZoom((zoom) => zoom.reset())
                            }
                            title="Fit to view"
                        >
                            Fit
                        </button>
                        <button
                            type="button"
                            className={styles.ghostButton}
                            disabled={!ready || Boolean(error)}
                            onClick={() => withZoom((zoom) => zoom.zoomTo(1))}
                            title="1:1 zoom"
                        >
                            1:1
                        </button>
                        <button
                            type="button"
                            className={styles.ghostButton}
                            disabled={!ready || Boolean(error)}
                            onClick={() => withZoom((zoom) => zoom.zoomBy(1.2))}
                            title="Zoom in"
                        >
                            +
                        </button>
                        <button
                            type="button"
                            className={styles.ghostButton}
                            disabled={!ready || Boolean(error)}
                            onClick={() => withZoom((zoom) => zoom.zoomBy(1 / 1.2))}
                            title="Zoom out"
                        >
                            −
                        </button>
                        <span className={styles.zoomLabel} aria-live="polite">
                            {zoomLabel}
                        </span>
                    </div>
                    <div
                        className={styles.exportGroup}
                        role="group"
                        aria-label="Export"
                    >
                        <button
                            type="button"
                            className={styles.exportButton}
                            onClick={() =>
                                void runExport('png', async () => {
                                    const figure = figureRef.current
                                    if (!figure) throw new Error('No diagram')
                                    await downloadMermaidPng(figure, 0)
                                })
                            }
                            disabled={exportDisabled}
                            title="Download PNG"
                        >
                            {busy === 'png' ? '…' : 'PNG'}
                        </button>
                        <button
                            type="button"
                            className={styles.exportButton}
                            onClick={() =>
                                void runExport('svg', () => {
                                    const figure = figureRef.current
                                    if (!figure) throw new Error('No diagram')
                                    downloadMermaidSvg(figure, 0)
                                })
                            }
                            disabled={exportDisabled}
                            title="Download SVG"
                        >
                            {busy === 'svg' ? '…' : 'SVG'}
                        </button>
                        <button
                            type="button"
                            className={styles.exportButton}
                            onClick={() =>
                                void runExport('mmd', () =>
                                    downloadMermaidSource(source, 0),
                                )
                            }
                            disabled={!source.trim() || Boolean(busy)}
                            title="Download Mermaid source (.mmd)"
                        >
                            {busy === 'mmd' ? '…' : '.mmd'}
                        </button>
                        <button
                            type="button"
                            className={styles.exportButton}
                            onClick={() =>
                                void runExport(
                                    'copy-mermaid',
                                    async () => {
                                        await copyMermaidSource(source)
                                    },
                                    'Mermaid copied',
                                )
                            }
                            disabled={!source.trim() || Boolean(busy)}
                            title="Copy Mermaid source to clipboard"
                        >
                            {busy === 'copy-mermaid' ? '…' : 'Copy Mermaid'}
                        </button>
                        <button
                            type="button"
                            className={styles.exportButton}
                            onClick={() =>
                                void runExport(
                                    'copy-svg',
                                    async () => {
                                        const figure = figureRef.current
                                        if (!figure) throw new Error('No diagram')
                                        await copyMermaidSvg(figure)
                                    },
                                    'SVG copied',
                                )
                            }
                            disabled={exportDisabled}
                            title="Copy SVG to clipboard"
                        >
                            {busy === 'copy-svg' ? '…' : 'Copy SVG'}
                        </button>
                        <button
                            type="button"
                            className={styles.exportButton}
                            onClick={() =>
                                void runExport(
                                    'copy-png',
                                    async () => {
                                        const figure = figureRef.current
                                        if (!figure) throw new Error('No diagram')
                                        await copyMermaidPng(figure)
                                    },
                                    'PNG copied',
                                )
                            }
                            disabled={exportDisabled}
                            title="Copy PNG to clipboard"
                        >
                            {busy === 'copy-png' ? '…' : 'Copy PNG'}
                        </button>
                    </div>
                </div>
            </div>
            {error ? (
                <p className={styles.previewError} role="alert">
                    {error}
                </p>
            ) : null}
            <figure
                ref={figureRef}
                className={`mermaid-diagram ${styles.previewFigure}`}
                data-diagram-theme={diagramTheme}
            />
        </section>
    )
}
