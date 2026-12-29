/** Shared `?s=` share payload primitives for app URL state. */

export const SHARE_PARAM = 's'
export const COMPRESSED_PREFIX = 'z.'

function toBase64Url(bytes: Uint8Array): string {
    let binary = ''
    for (const byte of bytes) binary += String.fromCharCode(byte)
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(encoded: string): Uint8Array {
    const padded = encoded.replace(/-/g, '+').replace(/_/g, '/')
    const pad = padded.length % 4 === 0 ? '' : '='.repeat(4 - (padded.length % 4))
    const binary = atob(padded + pad)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
    return bytes
}

async function deflateRaw(bytes: Uint8Array): Promise<Uint8Array> {
    const stream = new Blob([bytes as BlobPart])
        .stream()
        .pipeThrough(new CompressionStream('deflate-raw'))
    return new Uint8Array(await new Response(stream).arrayBuffer())
}

async function inflateRaw(
    bytes: Uint8Array,
    maxBytes: number,
): Promise<Uint8Array | null> {
    const stream = new Blob([bytes as BlobPart])
        .stream()
        .pipeThrough(new DecompressionStream('deflate-raw'))
    const reader = stream.getReader()
    const chunks: Uint8Array[] = []
    let total = 0
    for (;;) {
        const {done, value} = await reader.read()
        if (done) break
        total += value.byteLength
        if (total > maxBytes) {
            await reader.cancel()
            return null
        }
        chunks.push(value)
    }
    const out = new Uint8Array(total)
    let offset = 0
    for (const chunk of chunks) {
        out.set(chunk, offset)
        offset += chunk.byteLength
    }
    return out
}

/**
 * Encode text for a share payload: `z.` + base64url(deflate-raw(utf8)), or
 * bare base64url(utf8) when compression is unavailable (Safari < 16.4,
 * Firefox < 113, or no `deflate-raw` format in Chrome/Edge < 103).
 * With `preferShorter`, the bare form also wins when it is shorter.
 */
export async function encodePayload(text: string, preferShorter = false): Promise<string> {
    const bytes = new TextEncoder().encode(text)
    try {
        const compressed = COMPRESSED_PREFIX + toBase64Url(await deflateRaw(bytes))
        if (!preferShorter) return compressed
        const bare = toBase64Url(bytes)
        return compressed.length <= bare.length ? compressed : bare
    } catch {
        return toBase64Url(bytes)
    }
}

/** Decode either payload form back to text, or null if invalid or oversized. */
export async function decodePayload(encoded: string, maxBytes: number): Promise<string | null> {
    if (!encoded) return null
    try {
        const bytes = encoded.startsWith(COMPRESSED_PREFIX)
            ? await inflateRaw(fromBase64Url(encoded.slice(COMPRESSED_PREFIX.length)), maxBytes)
            : fromBase64Url(encoded)
        return bytes && new TextDecoder().decode(bytes)
    } catch {
        return null
    }
}

/** Read an encoded payload from `?s=` (optionally falling back to `#…`). */
export function readEncodedFromUrl(
    url: URL,
    options?: { legacyHash?: boolean },
): string {
    const fromQuery = url.searchParams.get(SHARE_PARAM)
    if (fromQuery) return fromQuery
    if (!options?.legacyHash) return ''
    const hash = url.hash
    return hash.startsWith('#') ? hash.slice(1) : hash
}

/** Write (or clear) the payload onto a URL using the query param. */
export function writeEncodedToUrl(url: URL, encoded: string): URL {
    const next = new URL(url.href)
    if (encoded) next.searchParams.set(SHARE_PARAM, encoded)
    else next.searchParams.delete(SHARE_PARAM)
    next.hash = ''
    return next
}

/** Update the current URL's payload, clearing it if history rejects the new URL. */
export function replaceEncodedUrl(encoded: string): void {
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
            // URL cannot hold the payload; the fallback store still has it.
        }
    }
}
