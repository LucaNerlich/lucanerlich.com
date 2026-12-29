import {
    useEffect,
    useEffectEvent,
    useRef,
    useState,
    type ReactNode,
} from 'react'
import {
    defaultKeymap,
    history,
    historyKeymap,
    indentWithTab,
} from '@codemirror/commands'
import {
    HighlightStyle,
    bracketMatching,
    defaultHighlightStyle,
    foldGutter,
    foldKeymap,
    indentOnInput,
    syntaxHighlighting,
} from '@codemirror/language'
import {lintGutter, setDiagnostics, type Diagnostic} from '@codemirror/lint'
import {
    highlightSelectionMatches,
    openSearchPanel,
    searchKeymap,
} from '@codemirror/search'
import {Compartment, EditorState, Transaction, type Text} from '@codemirror/state'
import {
    EditorView,
    keymap,
    lineNumbers,
    highlightActiveLine,
    highlightActiveLineGutter,
    drawSelection,
    dropCursor,
    rectangularSelection,
    crosshairCursor,
} from '@codemirror/view'
import {tags} from '@lezer/highlight'
import {mermaid} from 'codemirror-lang-mermaid'
import type {ParseErrorInfo} from '../_lib/parseError'
import styles from '../mermaid-playground.module.css'

type MermaidEditorProps = {
    value: string
    onChange: (next: string) => void
    parseError?: ParseErrorInfo | null
    onReady?: (api: MermaidEditorApi | null) => void
}

export type MermaidEditorApi = {
    getSelectionOffsets: () => {from: number; to: number}
    insertAtSelection: (text: string) => void
}

const wrapCompartment = new Compartment()

const mermaidHighlight = HighlightStyle.define([
    {tag: tags.keyword, color: 'var(--accent)'},
    {tag: tags.heading, color: 'var(--accent)', fontWeight: '700'},
    {tag: [tags.string, tags.operator], color: 'var(--text-muted, var(--custom-muted))'},
    {tag: tags.comment, color: 'var(--text-faint, #888)', fontStyle: 'italic'},
    {tag: [tags.variableName, tags.number], color: 'var(--text)'},
    {tag: tags.definition(tags.variableName), fontWeight: '650'},
])

const editorTheme = EditorView.theme({
    '&': {
        height: '100%',
        fontSize: '0.88rem',
        backgroundColor: 'var(--bg-subtle, var(--bg))',
        color: 'var(--text)',
    },
    '.cm-scroller': {
        fontFamily:
            'var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)',
        lineHeight: '1.45',
        overflow: 'auto',
    },
    '.cm-content': {
        caretColor: 'var(--accent)',
        padding: '0.65rem 0',
        minHeight: '22rem',
    },
    '.cm-gutters': {
        backgroundColor: 'var(--bg-elevated, var(--bg))',
        color: 'var(--text-muted, var(--custom-muted))',
        borderRight: '1px solid var(--border)',
    },
    '.cm-activeLineGutter': {
        backgroundColor: 'color-mix(in srgb, var(--accent) 12%, transparent)',
    },
    '.cm-activeLine': {
        backgroundColor: 'color-mix(in srgb, var(--accent) 8%, transparent)',
    },
    '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': {
        backgroundColor:
            'color-mix(in srgb, var(--accent) 28%, transparent) !important',
    },
    '.cm-cursor': {
        borderLeftColor: 'var(--accent)',
    },
    '.cm-panels': {
        backgroundColor: 'var(--bg-elevated, var(--bg))',
        color: 'var(--text)',
        borderTop: '1px solid var(--border)',
    },
    '.cm-panels.cm-panels-top': {
        borderBottom: '1px solid var(--border)',
        borderTop: 'none',
    },
    '.cm-textfield, .cm-button': {
        background: 'var(--bg-subtle, var(--bg))',
        border: '1px solid var(--border)',
        color: 'inherit',
        borderRadius: '4px',
    },
    '.cm-diagnostic-error': {
        borderLeftColor: 'var(--danger, #b00020)',
    },
    '.cm-lintRange-error': {
        backgroundImage: 'none',
        backgroundColor:
            'color-mix(in srgb, var(--danger, #b00020) 18%, transparent)',
    },
    '.cm-foldPlaceholder': {
        background: 'var(--bg-muted, var(--bg-subtle))',
        border: 'none',
        color: 'var(--text-muted)',
    },
})

const staticExtensions = [
    lineNumbers(),
    highlightActiveLineGutter(),
    highlightActiveLine(),
    drawSelection(),
    dropCursor(),
    rectangularSelection(),
    crosshairCursor(),
    history(),
    foldGutter(),
    indentOnInput(),
    bracketMatching(),
    highlightSelectionMatches(),
    lintGutter(),
    mermaid(),
    syntaxHighlighting(mermaidHighlight),
    syntaxHighlighting(defaultHighlightStyle, {fallback: true}),
    keymap.of([
        ...defaultKeymap,
        ...historyKeymap,
        ...foldKeymap,
        ...searchKeymap,
        indentWithTab,
    ]),
    editorTheme,
]

function diagnosticsFromError(
    doc: Text,
    parseError: ParseErrorInfo | null | undefined,
): Diagnostic[] {
    if (!parseError?.message) return []
    const lineNo = parseError.line
        ? Math.min(Math.max(1, parseError.line), doc.lines)
        : 1
    const line = doc.line(lineNo)
    let from = line.from
    let to = line.to
    if (parseError.column && parseError.column > 0) {
        from = Math.min(line.from + parseError.column - 1, line.to)
        to = Math.min(from + 1, line.to)
    }
    return [{from, to, severity: 'error', message: parseError.message}]
}

export default function MermaidEditor({
    value,
    onChange,
    parseError,
    onReady,
}: MermaidEditorProps): ReactNode {
    const hostRef = useRef<HTMLDivElement>(null)
    const viewRef = useRef<EditorView | null>(null)
    const [wrap, setWrap] = useState(true)

    const emitChange = useEffectEvent((next: string) => {
        onChange(next)
    })

    const announceReady = useEffectEvent((api: MermaidEditorApi | null) => {
        onReady?.(api)
    })

    useEffect(() => {
        const host = hostRef.current
        if (!host) return

        const view = new EditorView({
            parent: host,
            state: EditorState.create({
                doc: value,
                extensions: [
                    staticExtensions,
                    wrapCompartment.of(EditorView.lineWrapping),
                    EditorView.updateListener.of((update) => {
                        if (!update.docChanged) return
                        if (update.transactions.some((tr) => tr.annotation(Transaction.remote))) return
                        emitChange(update.state.doc.toString())
                    }),
                ],
            }),
        })
        viewRef.current = view

        announceReady({
            getSelectionOffsets: () => {
                const {from, to} = view.state.selection.main
                return {from, to}
            },
            insertAtSelection: (text: string) => {
                const {from, to} = view.state.selection.main
                view.dispatch({
                    changes: {from, to, insert: text},
                    selection: {anchor: from + text.length},
                })
                view.focus()
            },
        })

        return () => {
            view.destroy()
            viewRef.current = null
            announceReady(null)
        }
    }, [])

    useEffect(() => {
        const view = viewRef.current
        if (!view) return
        const current = view.state.doc.toString()
        if (current === value) return
        view.dispatch({
            changes: {from: 0, to: current.length, insert: value},
            annotations: Transaction.remote.of(true),
        })
    }, [value])

    useEffect(() => {
        const view = viewRef.current
        if (!view) return
        const diagnostics = diagnosticsFromError(view.state.doc, parseError)
        view.dispatch(setDiagnostics(view.state, diagnostics))
    }, [parseError, value])

    const toggleWrap = () => {
        const next = !wrap
        setWrap(next)
        viewRef.current?.dispatch({
            effects: wrapCompartment.reconfigure(next ? EditorView.lineWrapping : []),
        })
    }

    return (
        <div className={styles.editorShell}>
            <div className={styles.editorToolbar}>
                <button
                    type="button"
                    className={styles.ghostButton}
                    onClick={() => {
                        const view = viewRef.current
                        if (!view) return
                        view.focus()
                        openSearchPanel(view)
                    }}
                    title="Find (Ctrl/Cmd+F)"
                >
                    Find
                </button>
                <button
                    type="button"
                    className={wrap ? styles.chipActive : styles.chip}
                    aria-pressed={wrap}
                    onClick={toggleWrap}
                >
                    Wrap
                </button>
            </div>
            <div
                ref={hostRef}
                className={styles.cmHost}
                role="textbox"
                aria-label="Mermaid source"
            />
        </div>
    )
}
