/** Immutable list helpers for builder row UX (reorder / remove). */

export function moveItem<T>(items: T[], from: number, to: number): T[] {
    if (
        from < 0 ||
        to < 0 ||
        from >= items.length ||
        to >= items.length ||
        from === to
    ) {
        return items
    }
    const next = items.slice()
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item)
    return next
}

export function removeAt<T>(items: T[], index: number): T[] {
    if (index < 0 || index >= items.length) return items
    return items.filter((_, i) => i !== index)
}

export function updateAt<T>(items: T[], index: number, value: T): T[] {
    if (index < 0 || index >= items.length) return items
    const next = items.slice()
    next[index] = value
    return next
}
