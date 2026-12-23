import {DEFAULT_SOURCE} from './defaultSource'
import {getStorage, setStorage} from '../../../lib/storage'
import {replaceEncodedUrl} from '../../../lib/payload-codec'
import {
    decodeSource,
    encodeSource,
    readEncodedFromUrl,
} from './shareCodec'

export const STORAGE_KEY = 'lucanerlich-mermaid-playground:v1'
export const PERSIST_DEBOUNCE_MS = 400

type StoredDraft = {
    source?: unknown
    pendingUrl?: unknown
}

type LocalDraft = {
    source: string
    pendingUrl?: string
}

function readLocalDraft(): LocalDraft | null {
    try {
        const raw = getStorage(STORAGE_KEY)
        if (!raw) return null
        const parsed = JSON.parse(raw) as StoredDraft
        if (typeof parsed.source !== 'string' || !parsed.source.trim()) return null
        return {
            source: parsed.source,
            pendingUrl:
                typeof parsed.pendingUrl === 'string' ? parsed.pendingUrl : undefined,
        }
    } catch {
        return null
    }
}

export function readLocalSource(): string | null {
    return readLocalDraft()?.source ?? null
}

export function writeLocalSource(source: string, pendingUrl?: string): void {
    // Private mode / quota -- keep the session usable in memory.
    setStorage(
        STORAGE_KEY,
        JSON.stringify({
            source,
            updatedAt: Date.now(),
            ...(pendingUrl === undefined ? {} : {pendingUrl}),
        }),
    )
}

let latestPersist = 0

/** Save a draft immediately and invalidate any in-flight URL write. */
export function markLocalDraft(source: string): void {
    latestPersist += 1
    writeLocalSource(source, readEncodedFromUrl(new URL(window.location.href)))
}

/**
 * Prefer a pending local draft whose `pendingUrl` matches the current URL,
 * then `?s=`, then localStorage, then the default starter diagram.
 */
export async function resolveInitialSource(): Promise<string> {
    const fromUrl = readEncodedFromUrl(new URL(window.location.href))
    const local = readLocalDraft()
    if (local && local.pendingUrl === fromUrl) return local.source
    if (fromUrl) {
        const decoded = await decodeSource(fromUrl)
        if (decoded !== null) return decoded
    }
    return local?.source ?? DEFAULT_SOURCE
}

export async function persistSource(source: string): Promise<string | null> {
    const token = ++latestPersist
    writeLocalSource(source, readEncodedFromUrl(new URL(window.location.href)))
    try {
        const encoded = await encodeSource(source)
        if (token !== latestPersist) return null
        replaceEncodedUrl(encoded)
        if (readLocalSource() === source) writeLocalSource(source)
        return encoded
    } catch {
        // Keep local draft and clear any stale share payload so reload uses it.
        if (token === latestPersist) replaceEncodedUrl('')
        return null
    }
}
