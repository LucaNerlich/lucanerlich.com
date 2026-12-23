import {DEFAULT_SOURCE} from './defaultSource'
import {
    decodeSource,
    encodeSource,
    readEncodedFromUrl,
    writeEncodedToUrl,
} from './shareCodec'

export const STORAGE_KEY = 'lucanerlich-mermaid-playground:v1'
export const PERSIST_DEBOUNCE_MS = 400

type StoredDraft = {
    source?: unknown
}

export function readLocalSource(): string | null {
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY)
        if (!raw) return null
        const parsed = JSON.parse(raw) as StoredDraft
        return typeof parsed.source === 'string' && parsed.source.trim()
            ? parsed.source
            : null
    } catch {
        return null
    }
}

export function writeLocalSource(source: string): void {
    try {
        window.localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({source, updatedAt: Date.now()}),
        )
    } catch {
        // Private mode / quota -- keep the session usable in memory.
    }
}

export function replaceUrlSource(encoded: string): void {
    const next = writeEncodedToUrl(new URL(window.location.href), encoded)
    const href = next.pathname + next.search + next.hash
    const current =
        window.location.pathname + window.location.search + window.location.hash
    if (href === current) return
    try {
        window.history.replaceState(null, '', href)
    } catch {
        try {
            const cleared = writeEncodedToUrl(new URL(window.location.href), '')
            window.history.replaceState(
                null,
                '',
                cleared.pathname + cleared.search + cleared.hash,
            )
        } catch {
            // URL cannot hold the payload; localStorage still has it.
        }
    }
}

/** Prefer `?s=`, then localStorage, then the default starter diagram. */
export async function resolveInitialSource(): Promise<string> {
    const fromUrl = readEncodedFromUrl(new URL(window.location.href))
    if (fromUrl) {
        const decoded = await decodeSource(fromUrl)
        if (decoded !== null) return decoded
    }
    return readLocalSource() ?? DEFAULT_SOURCE
}

let latestPersist = 0

export async function persistSource(source: string): Promise<void> {
    writeLocalSource(source)
    const token = ++latestPersist
    try {
        const encoded = await encodeSource(source)
        if (token !== latestPersist) return
        replaceUrlSource(encoded)
    } catch {
        // Keep local draft and clear any stale share payload so reload uses it.
        if (token === latestPersist) replaceUrlSource('')
    }
}
