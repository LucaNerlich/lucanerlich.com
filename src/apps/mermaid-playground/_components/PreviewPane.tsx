import {useEffect, useEffectEvent, useRef, useState} from 'react'
import type {ReactNode} from 'react'
import type {Mounted} from 'pele'
import {downloadMermaidPng} from '../../../lib/mermaid-download'
import styles from '../mermaid-playground.module.css'

type PreviewPaneProps = {
    source: string
    onDownloadError?: (message: string) => void
}

export default function PreviewPane({
    source,
    onDownloadError,
}: PreviewPaneProps): ReactNode {
    const figureRef = useRef<HTMLElement>(null)
    const mountedRef = useRef<Mounted | null>(null)
    const [ready, setReady] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [downloading, setDownloading] = useState(false)

    const applySource = useEffectEvent((text: string) => {
        const mounted = mountedRef.current
        if (!mounted) return
        mounted.update(text)
        const nextError = mounted.error
        if (nextError && typeof nextError === 'object' && 'message' in nextError) {
            setError(String((nextError as {message: unknown}).message))
            return
        }
        if (nextError) {
            setError(String(nextError))
            return
        }
        setError(null)
    })

    useEffect(() => {
        const figure = figureRef.current
        if (!figure) return

        let cancelled = false

        void import('pele').then(({mount}) => {
            if (cancelled || !figureRef.current) return
            const mounted = mount(figureRef.current, source, {
                zoom: true,
                onError: (err) => {
                    const message =
                        err && typeof err === 'object' && 'message' in err
                            ? String((err as {message: unknown}).message)
                            : String(err)
                    setError(message)
                },
            })
            mountedRef.current = mounted
            setReady(true)
            if (!mounted.error) setError(null)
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

    const handleDownload = async () => {
        const figure = figureRef.current
        if (!figure) return
        setDownloading(true)
        try {
            await downloadMermaidPng(figure, 0)
        } catch (err) {
            const message =
                err instanceof Error ? err.message : 'PNG download failed'
            onDownloadError?.(message)
        } finally {
            setDownloading(false)
        }
    }

    return (
        <section className={styles.preview} aria-label="Live Mermaid preview">
            <div className={styles.previewToolbar}>
                <h2 className={styles.panelTitle}>Preview</h2>
                <button
                    type="button"
                    className={styles.primaryButton}
                    onClick={() => void handleDownload()}
                    disabled={!ready || Boolean(error) || downloading}
                >
                    {downloading ? 'Downloading…' : 'Download PNG'}
                </button>
            </div>
            {error ? (
                <p className={styles.previewError} role="alert">
                    {error}
                </p>
            ) : null}
            <figure
                ref={figureRef}
                className={`mermaid-diagram ${styles.previewFigure}`}
            />
        </section>
    )
}
