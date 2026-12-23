import {useCallback, useEffect, useEffectEvent, useRef, useState} from 'react'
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
    copyShareUrl: () => Promise<{ok: true; url: string} | {ok: false}>
}

/**
 * Owns Mermaid source plus:
 * - hydrate from `?s=` then localStorage
 * - debounced localStorage + `?s=` writes
 * - undo/redo stack (also debounced for typing)
 */
export function usePlaygroundSource(): PlaygroundSourceApi {
    const [source, setSource] = useState(DEFAULT_SOURCE)
    const [hydrated, setHydrated] = useState(false)
    const [history, setHistory] = useState<SourceHistory>(() =>
        createHistory(DEFAULT_SOURCE),
    )
    const historyRef = useRef(history)
    const sourceRef = useRef(source)
    const persistTimerRef = useRef<number | null>(null)
    const historyTimerRef = useRef<number | null>(null)

    useEffect(() => {
        historyRef.current = history
    }, [history])

    useEffect(() => {
        sourceRef.current = source
    }, [source])

    const clearTimers = useCallback(() => {
        if (persistTimerRef.current !== null) {
            window.clearTimeout(persistTimerRef.current)
            persistTimerRef.current = null
        }
        if (historyTimerRef.current !== null) {
            window.clearTimeout(historyTimerRef.current)
            historyTimerRef.current = null
        }
    }, [])

    const flushPersist = useEffectEvent((value: string) => {
        void persistSource(value)
    })

    const schedulePersist = useCallback((value: string) => {
        if (persistTimerRef.current !== null) {
            window.clearTimeout(persistTimerRef.current)
        }
        persistTimerRef.current = window.setTimeout(() => {
            persistTimerRef.current = null
            flushPersist(value)
        }, PERSIST_DEBOUNCE_MS)
    }, [])

    const scheduleHistory = useCallback((value: string) => {
        if (historyTimerRef.current !== null) {
            window.clearTimeout(historyTimerRef.current)
        }
        historyTimerRef.current = window.setTimeout(() => {
            historyTimerRef.current = null
            setHistory((prev) => pushEntry(prev, value))
        }, PERSIST_DEBOUNCE_MS)
    }, [])

    useEffect(() => {
        const onPageHide = () => {
            void persistSource(sourceRef.current)
        }
        window.addEventListener('pagehide', onPageHide)
        return () => window.removeEventListener('pagehide', onPageHide)
    }, [])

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
            clearTimers()
        }
    }, [clearTimers])

    const setDraft = useCallback(
        (next: string) => {
            markLocalDraft(next)
            setSource(next)
            scheduleHistory(next)
            schedulePersist(next)
        },
        [scheduleHistory, schedulePersist],
    )

    const commit = useCallback(
        (next: string) => {
            clearTimers()
            setSource(next)
            setHistory((prev) => pushEntry(prev, next))
            void persistSource(next)
        },
        [clearTimers],
    )

    const undo = useCallback(() => {
        clearTimers()
        const hist = historyRef.current
        const committed = currentEntry(hist)
        // Pending keystrokes have not been pushed yet -- first Undo restores
        // the last committed snapshot instead of no-oping.
        if (sourceRef.current !== committed) {
            setSource(committed)
            void persistSource(committed)
            return
        }
        const nextHistory = historyUndo(hist)
        if (nextHistory.index === hist.index) return
        const value = currentEntry(nextHistory)
        setHistory(nextHistory)
        setSource(value)
        void persistSource(value)
    }, [clearTimers])

    const redo = useCallback(() => {
        clearTimers()
        const hist = historyRef.current
        // Discard an uncommitted draft before walking the redo branch.
        if (sourceRef.current !== currentEntry(hist)) {
            setSource(currentEntry(hist))
            void persistSource(currentEntry(hist))
            return
        }
        const nextHistory = historyRedo(hist)
        if (nextHistory.index === hist.index) return
        const value = currentEntry(nextHistory)
        setHistory(nextHistory)
        setSource(value)
        void persistSource(value)
    }, [clearTimers])

    const copyShareUrl = useCallback(async (): Promise<{ok: true; url: string} | {ok: false}> => {
        clearTimers()
        const value = sourceRef.current
        setHistory((prev) => pushEntry(prev, value))
        try {
            const encoded = await persistSource(value)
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
    }, [clearTimers])

    const hasPendingDraft = source !== currentEntry(history)

    return {
        source,
        hydrated,
        canUndo: hasPendingDraft || historyCanUndo(history),
        canRedo: !hasPendingDraft && historyCanRedo(history),
        setDraft,
        commit,
        undo,
        redo,
        copyShareUrl,
    }
}
