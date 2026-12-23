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
import {Compartment, EditorState} from '@codemirror/state'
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
    focus: () => void
    getSelectionOffsets: () => {from: number; to: number}
    insertAtSelection: (text: string) => void
    openFind: () => void
}

const wrapCompartment = new Compartment()
const themeCompartment = new Compartment()

const mermaidHighlight = HighlightStyle.define([
    {tag: tags.keyword, color: 'var(--accent)'},
    {tag: tags.heading, color: 'var(--accent)', fontWeight: '700'},
    {tag: tags.string, color: 'var(--text-muted, var(--custom-muted))'},
    {tag: tags.comment, color: 'var(--text-faint, #888)', fontStyle: 'italic'},
    {tag: tags.variableName, color: 'var(--text)'},
    {tag: tags.operator, color: 'var(--text-muted, var(--custom-muted))'},
    {tag: tags.number, color: 'var(--text)'},
    {tag: tags.definition(tags.variableName), fontWeight: '650'},
])

function buildTheme() {
    return {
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
        '.cm-textfield': {
            background: 'var(--bg-subtle, var(--bg))',
            border: '1px solid var(--border)',
            color: 'inherit',
            borderRadius: '4px',
        },
        '.cm-button': {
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
    }
}

function diagnosticsFromError(
    doc: EditorState['doc'],
    parseError: ParseErrorInfo | null | undefined,
): Diagnostic[] {
    if (!parseError?.message) return []
    const lineCount = doc.lines
    const lineNo = parseError.line
        ? Math.min(Math.max(1, parseError.line), lineCount)
        : 1
    const line = doc.line(lineNo)
    let from = line.from
    let to = line.to
    if (parseError.column && parseError.column > 0) {
        from = Math.min(line.from + parseError.column - 1, line.to)
        to = Math.min(from + 1, line.to)
        if (to <= from) to = line.to
    }
    if (from === to && line.to > line.from) {
        to = line.to
    }
    if (to <= from) {
        to = Math.min(from + 1, line.to) || line.to
    }
    return [
        {
            from,
            to,
            severity: 'error',
            message: parseError.message,
        },
    ]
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
    const skipExternal = useRef(false)

    const emitChange = useEffectEvent((next: string) => {
        onChange(next)
    })

    const announceReady = useEffectEvent((api: MermaidEditorApi | null) => {
        onReady?.(api)
    })

    useEffect(() => {
        const host = hostRef.current
        if (!host) return

        const updateListener = EditorView.updateListener.of((update) => {
            if (!update.docChanged) return
            skipExternal.current = true
            emitChange(update.state.doc.toString())
        })

        const view = new EditorView({
            parent: host,
            state: EditorState.create({
                doc: value,
                extensions: [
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
                    wrapCompartment.of(EditorView.lineWrapping),
                    themeCompartment.of(EditorView.theme(buildTheme())),
                    updateListener,
                    EditorView.domEventHandlers({
                        blur: () => {
                            // commit happens via parent debounce
                            return false
                        },
                    }),
                ],
            }),
        })
        viewRef.current = view

        announceReady({
            focus: () => view.focus(),
            getSelectionOffsets: () => {
                const sel = view.state.selection.main
                return {from: sel.from, to: sel.to}
            },
            insertAtSelection: (text: string) => {
                const sel = view.state.selection.main
                view.dispatch({
                    changes: {from: sel.from, to: sel.to, insert: text},
                    selection: {
                        anchor: sel.from + text.length,
                    },
                })
                view.focus()
            },
            openFind: () => {
                view.focus()
                openSearchPanel(view)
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
        if (skipExternal.current) {
            skipExternal.current = false
            return
        }
        const current = view.state.doc.toString()
        if (current === value) return
        view.dispatch({
            changes: {from: 0, to: current.length, insert: value},
        })
    }, [value])

    useEffect(() => {
        const view = viewRef.current
        if (!view) return
        const diagnostics = diagnosticsFromError(view.state.doc, parseError)
        view.dispatch(setDiagnostics(view.state, diagnostics))
    }, [parseError, value])

    useEffect(() => {
        const view = viewRef.current
        if (!view) return
        view.dispatch({
            effects: wrapCompartment.reconfigure(
                wrap ? EditorView.lineWrapping : [],
            ),
        })
    }, [wrap])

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
                    onClick={() => setWrap((prev) => !prev)}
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
