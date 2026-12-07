import {useEffect, useEffectEvent, useLayoutEffect, useRef, useState} from 'react'
import type {ReactNode} from 'react'
import type {Mounted} from 'pele'
import {
    clearMermaidExportPanel,
    copyMermaidPng,
    copyMermaidSource,
    copyMermaidSvg,
    downloadMermaidPng,
    downloadMermaidSource,
    downloadMermaidSvg,
    placeMermaidExportPanel,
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

type ExportMenuId = 'download' | 'copy'

type ExportMenuItem = {
    id: string
    label: string
    title: string
    disabled?: boolean
    run: () => void | Promise<void>
    successMessage?: string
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
    const [openMenu, setOpenMenu] = useState<ExportMenuId | null>(null)
    const exportGroupRef = useRef<HTMLDivElement>(null)
    const downloadTriggerRef = useRef<HTMLButtonElement>(null)
    const copyTriggerRef = useRef<HTMLButtonElement>(null)
    const downloadPanelRef = useRef<HTMLDivElement>(null)
    const copyPanelRef = useRef<HTMLDivElement>(null)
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

    useLayoutEffect(() => {
        const trigger =
            openMenu === 'download'
                ? downloadTriggerRef.current
                : openMenu === 'copy'
                  ? copyTriggerRef.current
                  : null
        const panel =
            openMenu === 'download'
                ? downloadPanelRef.current
                : openMenu === 'copy'
                  ? copyPanelRef.current
                  : null

        if (trigger && panel) {
            placeMermaidExportPanel(trigger, panel)
            return () => clearMermaidExportPanel(panel)
        }

        if (downloadPanelRef.current) clearMermaidExportPanel(downloadPanelRef.current)
        if (copyPanelRef.current) clearMermaidExportPanel(copyPanelRef.current)
        return undefined
    }, [openMenu])

    useEffect(() => {
        if (!openMenu) return
        const onPointerDown = (event: PointerEvent) => {
            const root = exportGroupRef.current
            if (!root || !(event.target instanceof Node) || root.contains(event.target)) {
                return
            }
            setOpenMenu(null)
        }
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setOpenMenu(null)
        }
        const onViewportChange = () => setOpenMenu(null)
        document.addEventListener('pointerdown', onPointerDown)
        document.addEventListener('keydown', onKeyDown)
        window.addEventListener('resize', onViewportChange)
        document.addEventListener('scroll', onViewportChange, true)
        return () => {
            document.removeEventListener('pointerdown', onPointerDown)
            document.removeEventListener('keydown', onKeyDown)
            window.removeEventListener('resize', onViewportChange)
            document.removeEventListener('scroll', onViewportChange, true)
        }
    }, [openMenu])

    const withZoom = (fn: (zoom: NonNullable<Mounted['zoom']>) => void) => {
        const zoom = mountedRef.current?.zoom
        if (!zoom) return
        fn(zoom)
        refreshZoomLabel()
    }

    const exportDisabled = !ready || Boolean(error) || Boolean(busy)
    const sourceReady = Boolean(source.trim()) && !busy

    const runExport = async (
        label: string,
        action: () => void | Promise<void>,
        successMessage?: string,
    ) => {
        setOpenMenu(null)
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

    const requireFigure = (): HTMLElement => {
        const figure = figureRef.current
        if (!figure) throw new Error('No diagram')
        return figure
    }

    const downloadItems: ExportMenuItem[] = [
        {
            id: 'png',
            label: 'PNG',
            title: 'Download PNG',
            disabled: exportDisabled,
            run: async () => {
                await downloadMermaidPng(requireFigure(), 0)
            },
        },
        {
            id: 'svg',
            label: 'SVG',
            title: 'Download SVG',
            disabled: exportDisabled,
            run: () => {
                downloadMermaidSvg(requireFigure(), 0)
            },
        },
        {
            id: 'mmd',
            label: '.mmd',
            title: 'Download Mermaid source (.mmd)',
            disabled: !sourceReady,
            run: () => {
                downloadMermaidSource(source, 0)
            },
        },
    ]

    const copyItems: ExportMenuItem[] = [
        {
            id: 'copy-mermaid',
            label: 'Mermaid',
            title: 'Copy Mermaid source to clipboard',
            disabled: !sourceReady,
            run: async () => {
                await copyMermaidSource(source)
            },
            successMessage: 'Mermaid copied',
        },
        {
            id: 'copy-svg',
            label: 'SVG',
            title: 'Copy SVG to clipboard',
            disabled: exportDisabled,
            run: async () => {
                await copyMermaidSvg(requireFigure())
            },
            successMessage: 'SVG copied',
        },
        {
            id: 'copy-png',
            label: 'PNG',
            title: 'Copy PNG to clipboard',
            disabled: exportDisabled,
            run: async () => {
                await copyMermaidPng(requireFigure())
            },
            successMessage: 'PNG copied',
        },
    ]

    const renderExportMenu = (
        id: ExportMenuId,
        label: string,
        items: ExportMenuItem[],
    ): ReactNode => {
        const isOpen = openMenu === id
        const triggerRef = id === 'download' ? downloadTriggerRef : copyTriggerRef
        const panelRef = id === 'download' ? downloadPanelRef : copyPanelRef
        return (
            <div
                className={`${styles.exportMenu}${isOpen ? ` ${styles.exportMenuOpen}` : ''}`}
            >
                <button
                    ref={triggerRef}
                    type="button"
                    className={styles.exportButton}
                    aria-haspopup="menu"
                    aria-expanded={isOpen}
                    aria-label={label}
                    title={label}
                    disabled={Boolean(busy)}
                    onClick={() => setOpenMenu(isOpen ? null : id)}
                >
                    <span>{busy && openMenu === id ? '…' : label}</span>
                    <span className={styles.exportChevron} aria-hidden="true">
                        ▾
                    </span>
                </button>
                {isOpen ? (
                    <div
                        ref={panelRef}
                        className={styles.exportPanel}
                        role="menu"
                        aria-label={label}
                    >
                        {items.map((item) => (
                            <button
                                key={item.id}
                                type="button"
                                role="menuitem"
                                className={styles.exportMenuItem}
                                title={item.title}
                                disabled={item.disabled || Boolean(busy)}
                                onClick={() =>
                                    void runExport(
                                        item.id,
                                        item.run,
                                        item.successMessage,
                                    )
                                }
                            >
                                {busy === item.id ? '…' : item.label}
                            </button>
                        ))}
                    </div>
                ) : null}
            </div>
        )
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
                        ref={exportGroupRef}
                        className={styles.exportGroup}
                        role="group"
                        aria-label="Export"
                    >
                        {renderExportMenu('download', 'Download', downloadItems)}
                        {renderExportMenu('copy', 'Copy', copyItems)}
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
