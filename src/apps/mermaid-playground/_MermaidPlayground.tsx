import {
    useCallback,
    useEffect,
    useRef,
    useState,
    type CSSProperties,
    type ReactNode,
} from 'react'
import BuilderPanel from './_components/BuilderPanel'
import DraftsPanel from './_components/DraftsPanel'
import GalleryPanel from './_components/GalleryPanel'
import MermaidEditor, {
    type MermaidEditorApi,
} from './_components/MermaidEditor'
import PreviewPane, {
    type DiagramThemeMode,
} from './_components/PreviewPane'
import {DEFAULT_SOURCE} from './_lib/defaultSource'
import type {ParseErrorInfo} from './_lib/parseError'
import {buildShareUrl} from './_lib/shareCodec'
import type {Snippet} from './_lib/snippets'
import {usePlaygroundSource} from './_lib/usePlaygroundSource'
import styles from './mermaid-playground.module.css'

type WorkspaceTab = 'editor' | 'builder' | 'gallery' | 'drafts'
type MobilePane = 'workspace' | 'preview'

const SPLIT_STORAGE_KEY = 'lucanerlich-mermaid-playground:split:v1'
const THEME_STORAGE_KEY = 'lucanerlich-mermaid-playground:diagram-theme:v1'
const DEFAULT_SPLIT = 48

function readStoredSplit(): number {
    try {
        const raw = window.localStorage.getItem(SPLIT_STORAGE_KEY)
        const value = raw ? Number(raw) : DEFAULT_SPLIT
        if (!Number.isFinite(value)) return DEFAULT_SPLIT
        return Math.min(72, Math.max(28, value))
    } catch {
        return DEFAULT_SPLIT
    }
}

function readStoredTheme(): DiagramThemeMode {
    try {
        const raw = window.localStorage.getItem(THEME_STORAGE_KEY)
        if (raw === 'light' || raw === 'dark' || raw === 'auto') return raw
    } catch {
        // ignore
    }
    return 'auto'
}

export default function MermaidPlayground(): ReactNode {
    const {
        source,
        hydrated,
        canUndo,
        canRedo,
        setDraft,
        commit,
        undo,
        redo,
        copyShareUrl,
    } = usePlaygroundSource()
    const [tab, setTab] = useState<WorkspaceTab>('editor')
    const [mobilePane, setMobilePane] = useState<MobilePane>('workspace')
    const [banner, setBanner] = useState<string | null>(null)
    const [copied, setCopied] = useState(false)
    const [shareMeta, setShareMeta] = useState<string | null>(null)
    const [parseError, setParseError] = useState<ParseErrorInfo | null>(null)
    const [splitPct, setSplitPct] = useState(DEFAULT_SPLIT)
    const [diagramTheme, setDiagramTheme] =
        useState<DiagramThemeMode>('auto')
    const editorApiRef = useRef<MermaidEditorApi | null>(null)
    const splitRef = useRef<HTMLDivElement>(null)
    const draggingRef = useRef(false)
    const splitPctRef = useRef(DEFAULT_SPLIT)

    useEffect(() => {
        const initial = readStoredSplit()
        setSplitPct(initial)
        splitPctRef.current = initial
        setDiagramTheme(readStoredTheme())
    }, [])

    useEffect(() => {
        splitPctRef.current = splitPct
    }, [splitPct])

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            const meta = event.metaKey || event.ctrlKey
            if (!meta || event.altKey) return
            const target = event.target instanceof HTMLElement ? event.target : null
            if (target?.closest('input, textarea, select, [contenteditable="true"], .cm-editor') || target?.isContentEditable) return
            const key = event.key.toLowerCase()
            if (key === 'z' && !event.shiftKey) {
                event.preventDefault()
                undo()
                return
            }
            if ((key === 'z' && event.shiftKey) || key === 'y') {
                event.preventDefault()
                redo()
            }
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
    }, [undo, redo])

    useEffect(() => {
        const onMove = (event: PointerEvent) => {
            if (!draggingRef.current || !splitRef.current) return
            const rect = splitRef.current.getBoundingClientRect()
            if (rect.width <= 0) return
            const next = ((event.clientX - rect.left) / rect.width) * 100
            const clamped = Math.min(72, Math.max(28, next))
            splitPctRef.current = clamped
            setSplitPct(clamped)
        }
        const onUp = () => {
            if (!draggingRef.current) return
            draggingRef.current = false
            document.body.classList.remove('mp-splitting')
            try {
                window.localStorage.setItem(
                    SPLIT_STORAGE_KEY,
                    String(Math.round(splitPctRef.current * 10) / 10),
                )
            } catch {
                // ignore
            }
        }
        window.addEventListener('pointermove', onMove)
        window.addEventListener('pointerup', onUp)
        return () => {
            window.removeEventListener('pointermove', onMove)
            window.removeEventListener('pointerup', onUp)
        }
    }, [])

    const insertSnippet = useCallback(
        (snippet: Snippet) => {
            if (snippet.fragment) {
                const api = editorApiRef.current
                if (api) {
                    const {from} = api.getSelectionOffsets()
                    const prefix =
                        from > 0 && source[from - 1] !== '\n' ? '\n' : ''
                    api.insertAtSelection(`${prefix}${snippet.source}`)
                } else {
                    commit(`${source.trimEnd()}\n${snippet.source}`)
                }
            } else {
                commit(snippet.source)
            }
            setTab('editor')
            setMobilePane('preview')
            setBanner(null)
        },
        [source, commit],
    )

    const applyBuilder = useCallback(
        (next: string) => {
            commit(next)
            setTab('editor')
            setMobilePane('preview')
            setBanner(null)
        },
        [commit],
    )

    const handleShare = async () => {
        const ok = await copyShareUrl()
        if (!ok) {
            setBanner('Could not copy share link')
            setShareMeta(null)
            return
        }
        try {
            const url = await buildShareUrl(window.location.href, source)
            const encoded = new URL(url).searchParams.get('s') ?? ''
            setShareMeta(
                `Link copied · ${url.length} chars (payload ${encoded.length})`,
            )
        } catch {
            setShareMeta('Link copied')
        }
        setCopied(true)
        window.setTimeout(() => setCopied(false), 1800)
        setBanner(null)
    }

    const cycleTheme = () => {
        setDiagramTheme((prev) => {
            const next =
                prev === 'auto' ? 'light' : prev === 'light' ? 'dark' : 'auto'
            try {
                window.localStorage.setItem(THEME_STORAGE_KEY, next)
            } catch {
                // ignore
            }
            return next
        })
    }

    if (!hydrated) {
        return (
            <div className={styles.shell} aria-busy="true">
                <p className={styles.loading}>Loading playground…</p>
            </div>
        )
    }

    return (
        <div className={styles.shell}>
            <header className={styles.header}>
                <div className={styles.headerText}>
                    <h1 className={styles.title}>Mermaid playground</h1>
                    <p className={styles.subtitle}>
                        Draft with builders or gallery examples, edit Mermaid
                        text with highlighting, and preview live with Pele.
                        Autosave stays in this browser; share with a compressed{' '}
                        <code>?s=</code> URL.
                    </p>
                </div>
                <div className={styles.headerActions}>
                    <div
                        className={styles.historyGroup}
                        role="group"
                        aria-label="History"
                    >
                        <button
                            type="button"
                            className={styles.secondaryButton}
                            onClick={undo}
                            disabled={!canUndo}
                            title="Undo (Ctrl/Cmd+Z)"
                        >
                            Undo
                        </button>
                        <button
                            type="button"
                            className={styles.secondaryButton}
                            onClick={redo}
                            disabled={!canRedo}
                            title="Redo (Ctrl/Cmd+Shift+Z)"
                        >
                            Redo
                        </button>
                    </div>
                    <button
                        type="button"
                        className={styles.secondaryButton}
                        onClick={cycleTheme}
                        title="Diagram theme independent of the site theme"
                    >
                        Diagram:{' '}
                        {diagramTheme === 'auto'
                            ? 'auto'
                            : diagramTheme === 'light'
                              ? 'light'
                              : 'dark'}
                    </button>
                    <button
                        type="button"
                        className={styles.secondaryButton}
                        onClick={() => void handleShare()}
                    >
                        {copied ? 'Copied link' : 'Copy share link'}
                    </button>
                    <button
                        type="button"
                        className={styles.secondaryButton}
                        onClick={() => {
                            commit(DEFAULT_SOURCE)
                            setBanner(null)
                            setShareMeta(null)
                        }}
                    >
                        Reset
                    </button>
                    <a
                        className={styles.textLink}
                        href="/building-for-the-web/mermaid-diagrams"
                    >
                        Diagrams guide
                    </a>
                </div>
            </header>

            {shareMeta ? (
                <p className={styles.shareMeta} role="status">
                    {shareMeta}
                </p>
            ) : null}

            {banner ? (
                <p className={styles.banner} role="status">
                    {banner}
                    <button
                        type="button"
                        className={styles.bannerClose}
                        aria-label="Dismiss"
                        onClick={() => setBanner(null)}
                    >
                        ×
                    </button>
                </p>
            ) : null}

            <div
                className={styles.mobileTabs}
                role="tablist"
                aria-label="Mobile panes"
            >
                <button
                    type="button"
                    role="tab"
                    aria-selected={mobilePane === 'workspace'}
                    className={
                        mobilePane === 'workspace'
                            ? styles.chipActive
                            : styles.chip
                    }
                    onClick={() => setMobilePane('workspace')}
                >
                    Edit
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={mobilePane === 'preview'}
                    className={
                        mobilePane === 'preview'
                            ? styles.chipActive
                            : styles.chip
                    }
                    onClick={() => setMobilePane('preview')}
                >
                    Preview
                </button>
            </div>

            <div
                className={styles.layout}
                ref={splitRef}
                style={
                    {
                        '--mp-split': `${splitPct}%`,
                    } as CSSProperties
                }
            >
                <section
                    className={
                        mobilePane === 'workspace'
                            ? styles.workspace
                            : `${styles.workspace} ${styles.paneHiddenMobile}`
                    }
                    aria-label="Editor workspace"
                >
                    <div
                        className={styles.workspaceTabs}
                        role="tablist"
                        aria-label="Workspace tools"
                    >
                        {(
                            [
                                ['editor', 'Editor'],
                                ['builder', 'Build'],
                                ['gallery', 'Gallery'],
                                ['drafts', 'Drafts'],
                            ] as const
                        ).map(([id, label]) => (
                            <button
                                key={id}
                                type="button"
                                role="tab"
                                aria-selected={tab === id}
                                className={
                                    tab === id
                                        ? styles.chipActive
                                        : styles.chip
                                }
                                onClick={() => setTab(id)}
                            >
                                {label}
                            </button>
                        ))}
                    </div>

                    {tab === 'editor' ? (
                        <MermaidEditor
                            value={source}
                            onChange={setDraft}
                            parseError={parseError}
                            onReady={(api) => {
                                editorApiRef.current = api
                            }}
                        />
                    ) : null}
                    {tab === 'builder' ? (
                        <BuilderPanel
                            source={source}
                            onApply={applyBuilder}
                        />
                    ) : null}
                    {tab === 'gallery' ? (
                        <GalleryPanel onLoad={insertSnippet} />
                    ) : null}
                    {tab === 'drafts' ? (
                        <DraftsPanel
                            source={source}
                            onLoad={(next) => {
                                commit(next)
                                setTab('editor')
                                setMobilePane('preview')
                            }}
                        />
                    ) : null}
                </section>

                <div
                    className={styles.splitHandle}
                    role="separator"
                    aria-orientation="vertical"
                    aria-label="Resize editor and preview"
                    aria-valuemin={28}
                    aria-valuemax={72}
                    aria-valuenow={Math.round(splitPct)}
                    tabIndex={0}
                    onPointerDown={(event) => {
                        event.preventDefault()
                        draggingRef.current = true
                        document.body.classList.add('mp-splitting')
                        ;(event.target as HTMLElement).setPointerCapture(
                            event.pointerId,
                        )
                    }}
                    onKeyDown={(event) => {
                        if (event.key === 'ArrowLeft') {
                            setSplitPct((value) => Math.max(28, value - 2))
                        } else if (event.key === 'ArrowRight') {
                            setSplitPct((value) => Math.min(72, value + 2))
                        }
                    }}
                />

                <div
                    className={
                        mobilePane === 'preview'
                            ? styles.previewWrap
                            : `${styles.previewWrap} ${styles.paneHiddenMobile}`
                    }
                >
                    <PreviewPane
                        source={source}
                        diagramTheme={diagramTheme}
                        onDownloadError={(message) => {
                            setBanner(message)
                            setShareMeta(null)
                        }}
                        onCopyStatus={(message) => {
                            if (!message) return
                            setBanner(null)
                            setShareMeta(message)
                            window.setTimeout(() => {
                                setShareMeta((current) =>
                                    current === message ? null : current,
                                )
                            }, 1800)
                        }}
                        onParseError={setParseError}
                    />
                </div>
            </div>
        </div>
    )
}
