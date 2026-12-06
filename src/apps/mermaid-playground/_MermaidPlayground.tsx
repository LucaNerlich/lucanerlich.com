import {
    useCallback,
    useEffect,
    useRef,
    useState,
    type ReactNode,
} from 'react'
import BuilderPanel from './_components/BuilderPanel'
import PreviewPane from './_components/PreviewPane'
import SnippetPanel from './_components/SnippetPanel'
import {DEFAULT_SOURCE} from './_lib/defaultSource'
import type {Snippet} from './_lib/snippets'
import styles from './mermaid-playground.module.css'

const STORAGE_KEY = 'lucanerlich-mermaid-playground:v1'

type WorkspaceTab = 'editor' | 'builder' | 'snippets'
type MobilePane = 'workspace' | 'preview'

function readStoredSource(): string {
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY)
        if (!raw) return DEFAULT_SOURCE
        const parsed = JSON.parse(raw) as {source?: unknown}
        return typeof parsed.source === 'string' && parsed.source.trim()
            ? parsed.source
            : DEFAULT_SOURCE
    } catch {
        return DEFAULT_SOURCE
    }
}

export default function MermaidPlayground(): ReactNode {
    const [hydrated, setHydrated] = useState(false)
    const [source, setSource] = useState(DEFAULT_SOURCE)
    const [tab, setTab] = useState<WorkspaceTab>('editor')
    const [mobilePane, setMobilePane] = useState<MobilePane>('workspace')
    const [banner, setBanner] = useState<string | null>(null)
    const editorRef = useRef<HTMLTextAreaElement>(null)

    useEffect(() => {
        setSource(readStoredSource())
        setHydrated(true)
    }, [])

    useEffect(() => {
        if (!hydrated) return
        try {
            window.localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify({source, updatedAt: Date.now()}),
            )
        } catch {
            // Private mode / quota -- keep the session usable in memory.
        }
    }, [source, hydrated])

    const insertSnippet = useCallback((snippet: Snippet) => {
        if (snippet.fragment) {
            const editor = editorRef.current
            if (editor) {
                const start = editor.selectionStart
                const end = editor.selectionEnd
                const next =
                    source.slice(0, start) +
                    (start > 0 && source[start - 1] !== '\n' ? '\n' : '') +
                    snippet.source +
                    source.slice(end)
                setSource(next)
                window.requestAnimationFrame(() => {
                    const caret = start + snippet.source.length + 1
                    editor.focus()
                    editor.setSelectionRange(caret, caret)
                })
            } else {
                setSource((prev) => `${prev.trimEnd()}\n${snippet.source}`)
            }
        } else {
            setSource(snippet.source)
        }
        setTab('editor')
        setMobilePane('preview')
        setBanner(null)
    }, [source])

    const applyBuilder = useCallback((next: string) => {
        setSource(next)
        setTab('editor')
        setMobilePane('preview')
        setBanner(null)
    }, [])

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
                        Draft with forms or snippets, edit the Mermaid text, and
                        preview live with Pele. Download PNG uses the site theme.
                    </p>
                </div>
                <div className={styles.headerActions}>
                    <button
                        type="button"
                        className={styles.secondaryButton}
                        onClick={() => {
                            setSource(DEFAULT_SOURCE)
                            setBanner(null)
                        }}
                    >
                        Reset
                    </button>
                    <a
                        className={styles.textLink}
                        href="/building-for-the-web/mermaid-diagrams/"
                    >
                        Diagrams guide
                    </a>
                </div>
            </header>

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

            <div className={styles.mobileTabs} role="tablist" aria-label="Mobile panes">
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
                        mobilePane === 'preview' ? styles.chipActive : styles.chip
                    }
                    onClick={() => setMobilePane('preview')}
                >
                    Preview
                </button>
            </div>

            <div className={styles.layout}>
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
                                ['snippets', 'Snippets'],
                            ] as const
                        ).map(([id, label]) => (
                            <button
                                key={id}
                                type="button"
                                role="tab"
                                aria-selected={tab === id}
                                className={
                                    tab === id ? styles.chipActive : styles.chip
                                }
                                onClick={() => setTab(id)}
                            >
                                {label}
                            </button>
                        ))}
                    </div>

                    {tab === 'editor' ? (
                        <label className={styles.editorLabel}>
                            <span className={styles.visuallyHidden}>
                                Mermaid source
                            </span>
                            <textarea
                                ref={editorRef}
                                className={styles.editor}
                                value={source}
                                spellCheck={false}
                                onChange={(event) =>
                                    setSource(event.target.value)
                                }
                            />
                        </label>
                    ) : null}
                    {tab === 'builder' ? (
                        <BuilderPanel onApply={applyBuilder} />
                    ) : null}
                    {tab === 'snippets' ? (
                        <SnippetPanel onInsert={insertSnippet} />
                    ) : null}
                </section>

                <div
                    className={
                        mobilePane === 'preview'
                            ? styles.previewWrap
                            : `${styles.previewWrap} ${styles.paneHiddenMobile}`
                    }
                >
                    <PreviewPane
                        source={source}
                        onDownloadError={(message) => setBanner(message)}
                    />
                </div>
            </div>
        </div>
    )
}
