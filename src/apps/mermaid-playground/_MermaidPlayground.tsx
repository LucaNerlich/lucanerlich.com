import {
    useEffect,
    useEffectEvent,
    useRef,
    useState,
    type CSSProperties,
    type ReactNode,
} from 'react'
import {getStorage, setStorage} from '../../lib/storage'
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
import type {Snippet} from './_lib/snippets'
import {usePlaygroundSource} from './_lib/usePlaygroundSource'
import styles from './mermaid-playground.module.css'

type WorkspaceTab = 'editor' | 'builder' | 'gallery' | 'drafts'
type MobilePane = 'workspace' | 'preview'

const WORKSPACE_TABS: Array<[WorkspaceTab, string]> = [
    ['editor', 'Editor'],
    ['builder', 'Build'],
    ['gallery', 'Gallery'],
    ['drafts', 'Drafts'],
]
const MOBILE_TABS: Array<[MobilePane, string]> = [
    ['workspace', 'Edit'],
    ['preview', 'Preview'],
]

const SPLIT_STORAGE_KEY = 'lucanerlich-mermaid-playground:split:v1'
const THEME_STORAGE_KEY = 'lucanerlich-mermaid-playground:diagram-theme:v1'
const DEFAULT_SPLIT = 48

const clampSplit = (value: number) => Math.min(72, Math.max(28, value))

function readStoredSplit(): number {
    const raw = getStorage(SPLIT_STORAGE_KEY)
    const value = raw ? Number(raw) : DEFAULT_SPLIT
    return Number.isFinite(value) ? clampSplit(value) : DEFAULT_SPLIT
}

function readStoredTheme(): DiagramThemeMode {
    const raw = getStorage(THEME_STORAGE_KEY)
    return raw === 'light' || raw === 'dark' ? raw : 'auto'
}

function Tabs<T extends string>({
    className,
    label,
    tabs,
    active,
    onSelect,
}: {
    className: string
    label: string
    tabs: Array<[T, string]>
    active: T
    onSelect: (id: T) => void
}): ReactNode {
    return (
        <div className={className} role="tablist" aria-label={label}>
            {tabs.map(([id, text]) => (
                <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active === id}
                    className={active === id ? styles.chipActive : styles.chip}
                    onClick={() => onSelect(id)}
                >
                    {text}
                </button>
            ))}
        </div>
    )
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
    const splitDragCleanupRef = useRef<(() => void) | null>(null)

    useEffect(() => {
        setSplitPct(readStoredSplit())
        setDiagramTheme(readStoredTheme())
    }, [])

    useEffect(() => () => splitDragCleanupRef.current?.(), [])

    const onHistoryKey = useEffectEvent((event: KeyboardEvent) => {
        const meta = event.metaKey || event.ctrlKey
        if (!meta || event.altKey) return
        const target = event.target instanceof HTMLElement ? event.target : null
        if (target?.closest('input, textarea, select, [contenteditable="true"], .cm-editor') || target?.isContentEditable) return
        const key = event.key.toLowerCase()
        if (key === 'z' && !event.shiftKey) {
            event.preventDefault()
            undo()
        } else if ((key === 'z' && event.shiftKey) || key === 'y') {
            event.preventDefault()
            redo()
        }
    })

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => onHistoryKey(event)
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
    }, [])

    const startSplitDrag = () => {
        splitDragCleanupRef.current?.()
        let latest = splitPct
        document.body.classList.add('mp-splitting')
        const cleanup = () => {
            window.removeEventListener('pointermove', onMove)
            window.removeEventListener('pointerup', onUp)
            window.removeEventListener('pointercancel', onUp)
            document.body.classList.remove('mp-splitting')
            splitDragCleanupRef.current = null
        }
        const onMove = (event: PointerEvent) => {
            const rect = splitRef.current?.getBoundingClientRect()
            if (!rect || rect.width <= 0) return
            latest = clampSplit(((event.clientX - rect.left) / rect.width) * 100)
            setSplitPct(latest)
        }
        const onUp = () => {
            cleanup()
            setStorage(SPLIT_STORAGE_KEY, String(Math.round(latest * 10) / 10))
        }
        splitDragCleanupRef.current = cleanup
        window.addEventListener('pointermove', onMove)
        window.addEventListener('pointerup', onUp)
        window.addEventListener('pointercancel', onUp)
    }

    const showEditor = () => {
        setTab('editor')
        setMobilePane('preview')
    }

    const insertSnippet = (snippet: Snippet) => {
        const api = editorApiRef.current
        if (!snippet.fragment) {
            commit(snippet.source)
        } else if (api) {
            const {from} = api.getSelectionOffsets()
            const prefix = from > 0 && source[from - 1] !== '\n' ? '\n' : ''
            api.insertAtSelection(`${prefix}${snippet.source}`)
        } else {
            commit(`${source.trimEnd()}\n${snippet.source}`)
        }
        showEditor()
        setBanner(null)
    }

    const applyBuilder = (next: string) => {
        commit(next)
        showEditor()
        setBanner(null)
    }

    const handleShare = async () => {
        const result = await copyShareUrl()
        if (!result.ok) {
            setBanner('Could not copy share link')
            setShareMeta(null)
            return
        }
        const url = result.url
        const encoded = new URL(url).searchParams.get('s') ?? ''
        setShareMeta(
            `Link copied · ${url.length} chars (payload ${encoded.length})`,
        )
        setCopied(true)
        window.setTimeout(() => setCopied(false), 1800)
        setBanner(null)
    }

    const cycleTheme = () => {
        setDiagramTheme((prev) => {
            const next =
                prev === 'auto' ? 'light' : prev === 'light' ? 'dark' : 'auto'
            setStorage(THEME_STORAGE_KEY, next)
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
                        Diagram: {diagramTheme}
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

            <Tabs
                className={styles.mobileTabs}
                label="Mobile panes"
                tabs={MOBILE_TABS}
                active={mobilePane}
                onSelect={setMobilePane}
            />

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
                    <Tabs
                        className={styles.workspaceTabs}
                        label="Workspace tools"
                        tabs={WORKSPACE_TABS}
                        active={tab}
                        onSelect={setTab}
                    />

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
                                showEditor()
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
                        startSplitDrag()
                        event.currentTarget.setPointerCapture(event.pointerId)
                    }}
                    onKeyDown={(event) => {
                        const delta =
                            event.key === 'ArrowLeft' ? -2 : event.key === 'ArrowRight' ? 2 : 0
                        if (delta) setSplitPct((value) => clampSplit(value + delta))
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
