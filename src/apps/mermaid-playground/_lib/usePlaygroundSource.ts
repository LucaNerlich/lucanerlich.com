import {useEffect, useRef, useState} from 'react'
import {DEFAULT_SOURCE} from './defaultSource'
import {
    canRedo as historyCanRedo,
    canUndo as historyCanUndo,
    createHistory,
    currentEntry,
    pushEntry,
    redo as historyRedo,
    undo as historyUndo,
    type SourceHistory,
} from './history'
import {
    PERSIST_DEBOUNCE_MS,
    markLocalDraft,
    persistSource,
    resolveInitialSource,
} from './persist'
import {writeEncodedToUrl} from './shareCodec'

type ShareResult = {ok: true; url: string} | {ok: false}

export type PlaygroundSourceApi = {
    source: string
    hydrated: boolean
    canUndo: boolean
    canRedo: boolean
    /** Live edit (typing). History + persist commit after debounce. */
    setDraft: (next: string) => void
    /** Immediate commit (builder, snippet, reset). */
    commit: (next: string) => void
    undo: () => void
    redo: () => void
    copyShareUrl: () => Promise<ShareResult>
}

/**
 * Owns Mermaid source plus:
 * - hydrate from `?s=` (unless a pending local draft matches it) then localStorage
 * - synchronous localStorage writes + debounced `?s=` writes
 * - undo/redo stack (debounced for typing)
 */
export function usePlaygroundSource(): PlaygroundSourceApi {
    const [source, setSource] = useState(DEFAULT_SOURCE)
    const [hydrated, setHydrated] = useState(false)
    const [history, setHistory] = useState<SourceHistory>(() =>
        createHistory(DEFAULT_SOURCE),
    )
    const timerRef = useRef<number | undefined>(undefined)

    useEffect(() => {
        let cancelled = false
        void resolveInitialSource().then((initial) => {
            if (cancelled) return
            setSource(initial)
            setHistory(createHistory(initial))
            setHydrated(true)
            // Sync URL when we loaded from localStorage so refresh keeps `?s=`.
            void persistSource(initial)
        })
        return () => {
            cancelled = true
            window.clearTimeout(timerRef.current)
        }
    }, [])

    const setDraft = (next: string) => {
        markLocalDraft(next)
        setSource(next)
        window.clearTimeout(timerRef.current)
        timerRef.current = window.setTimeout(() => {
            setHistory((prev) => pushEntry(prev, next))
            void persistSource(next)
        }, PERSIST_DEBOUNCE_MS)
    }

    const commit = (next: string) => {
        window.clearTimeout(timerRef.current)
        setSource(next)
        setHistory((prev) => pushEntry(prev, next))
        void persistSource(next)
    }

    const step = (move: (history: SourceHistory) => SourceHistory) => {
        window.clearTimeout(timerRef.current)
        const committed = currentEntry(history)
        // Pending keystrokes have not been pushed yet -- first Undo/Redo
        // restores the last committed snapshot.
        if (source !== committed) {
            setSource(committed)
            void persistSource(committed)
            return
        }
        const nextHistory = move(history)
        if (nextHistory.index === history.index) return
        const value = currentEntry(nextHistory)
        setHistory(nextHistory)
        setSource(value)
        void persistSource(value)
    }

    const copyShareUrl = async (): Promise<ShareResult> => {
        window.clearTimeout(timerRef.current)
        setHistory((prev) => pushEntry(prev, source))
        try {
            const encoded = await persistSource(source)
            if (encoded === null) return {ok: false}
            const shareUrl = writeEncodedToUrl(
                new URL(window.location.href),
                encoded,
            ).toString()
            await navigator.clipboard.writeText(shareUrl)
            return {ok: true, url: shareUrl}
        } catch {
            return {ok: false}
        }
    }

    const hasPendingDraft = source !== currentEntry(history)

    return {
        source,
        hydrated,
        canUndo: hasPendingDraft || historyCanUndo(history),
        canRedo: !hasPendingDraft && historyCanRedo(history),
        setDraft,
        commit,
        undo: () => step(historyUndo),
        redo: () => step(historyRedo),
        copyShareUrl,
    }
}
