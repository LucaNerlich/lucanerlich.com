/**
 * Helpers for building safe Mermaid identifiers and labels from form input.
 */

const ID_RE = /^[A-Za-z][A-Za-z0-9_]*$/

/** Turn free text into a Mermaid-safe node/participant id. */
export function toMermaidId(raw: string, fallback: string): string {
    const trimmed = raw.trim()
    const base = trimmed
        .replace(/[^A-Za-z0-9_]+/g, '_')
        .replace(/^_+|_+$/g, '')
    if (!base) return fallback
    const withLetter = /^[A-Za-z]/.test(base) ? base : `n_${base}`
    return withLetter.slice(0, 48)
}

export function isMermaidId(value: string): boolean {
    return ID_RE.test(value)
}

/**
 * Quote a Mermaid label when it contains characters that break unquoted syntax.
 */
export function formatLabel(raw: string): string {
    const text = raw.trim() || 'Node'
    if (/[()[\]{}|/\\"#]/.test(text) || /\s/.test(text)) {
        return `"${text.replace(/"/g, "'")}"`
    }
    return text
}

/** Escape text used inside Mermaid sequence message descriptions. */
export function formatMessage(raw: string): string {
    return raw.trim().replace(/\n+/g, ' ').slice(0, 120) || 'message'
}
