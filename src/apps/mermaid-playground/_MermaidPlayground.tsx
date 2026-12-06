import {useCallback, useEffect, useRef, useState, type ReactNode} from 'react'
import BuilderPanel from './_components/BuilderPanel'
import PreviewPane from './_components/PreviewPane'
import SnippetPanel from './_components/SnippetPanel'
import {DEFAULT_SOURCE} from './_lib/defaultSource'
import type {Snippet} from './_lib/snippets'
import {usePlaygroundSource} from './_lib/usePlaygroundSource'
import styles from './mermaid-playground.module.css'

type WorkspaceTab = 'editor' | 'builder' | 'snippets'
type MobilePane = 'workspace' | 'preview'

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
    const editorRef = useRef<HTMLTextAreaElement>(null)

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            const meta = event.metaKey || event.ctrlKey
            if (!meta || event.altKey) return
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

    const insertSnippet = useCallback(
        (snippet: Snippet) => {
            let next = source
            if (snippet.fragment) {
                const editor = editorRef.current
                if (editor) {
                    const start = editor.selectionStart
                    const end = editor.selectionEnd
                    next =
                        source.slice(0, start) +
                        (start > 0 && source[start - 1] !== '\n' ? '\n' : '') +
                        snippet.source +
                        source.slice(end)
                    commit(next)
                    window.requestAnimationFrame(() => {
                        const caret = start + snippet.source.length + 1
                        editor.focus()
                        editor.setSelectionRange(caret, caret)
                    })
                } else {
                    next = `${source.trimEnd()}\n${snippet.source}`
                    commit(next)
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
            return
        }
        setCopied(true)
        window.setTimeout(() => setCopied(false), 1500)
        setBanner(null)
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
                        Draft with forms or snippets, edit the Mermaid text, and
                        preview live with Pele. Changes autosave to this browser
                        and into a shareable <code>?s=</code> URL.
                    </p>
                </div>
                <div className={styles.headerActions}>
                    <div className={styles.historyGroup} role="group" aria-label="History">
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
                                    setDraft(event.target.value)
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
