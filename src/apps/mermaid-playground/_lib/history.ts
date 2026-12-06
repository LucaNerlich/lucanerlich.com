/** Bounded linear undo/redo stack for Mermaid source strings. */

export type SourceHistory = {
    entries: string[]
    index: number
}

export const HISTORY_LIMIT = 50

export function createHistory(initial: string): SourceHistory {
    return {entries: [initial], index: 0}
}

export function currentEntry(history: SourceHistory): string {
    return history.entries[history.index] ?? ''
}

export function canUndo(history: SourceHistory): boolean {
    return history.index > 0
}

export function canRedo(history: SourceHistory): boolean {
    return history.index < history.entries.length - 1
}

/**
 * Commit `next` as a new history entry. No-ops when it matches the current
 * entry. Truncates any redo branch and caps length at HISTORY_LIMIT.
 */
export function pushEntry(history: SourceHistory, next: string): SourceHistory {
    if (currentEntry(history) === next) return history
    const trimmed = history.entries.slice(0, history.index + 1)
    trimmed.push(next)
    while (trimmed.length > HISTORY_LIMIT) trimmed.shift()
    return {entries: trimmed, index: trimmed.length - 1}
}

export function undo(history: SourceHistory): SourceHistory {
    if (!canUndo(history)) return history
    return {...history, index: history.index - 1}
}

export function redo(history: SourceHistory): SourceHistory {
    if (!canRedo(history)) return history
    return {...history, index: history.index + 1}
}
