/**
 * Encode / decode Mermaid source for `?s=` share links.
 *
 * Format mirrors splitter loosely:
 * - `z.` + base64url(deflate-raw(utf8)) preferred
 * - bare base64url(utf8) fallback when CompressionStream is missing
 */

export const SHARE_PARAM = 's'
export const COMPRESSED_PREFIX = 'z.'

const MAX_SOURCE_CHARS = 100_000
const MAX_INFLATED_BYTES = MAX_SOURCE_CHARS * 4
const MAX_BARE_PAYLOAD_CHARS = Math.ceil((MAX_INFLATED_BYTES * 4) / 3) + 16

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

async function inflateRaw(bytes: Uint8Array): Promise<Uint8Array | null> {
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
        if (total > MAX_INFLATED_BYTES) {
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

function clampSource(source: string): string | null {
    if (typeof source !== 'string') return null
    if (source.length > MAX_SOURCE_CHARS) return null
    return source
}

/**
 * Compress Mermaid source for a shareable query payload.
 * Prefers deflate-raw (`z.`) and picks the shorter of compressed vs bare
 * base64 when both work -- decode still accepts either form.
 */
export async function encodeSource(source: string): Promise<string> {
    const clamped = clampSource(source)
    if (clamped === null) throw new Error('Diagram too large to share')
    const bytes = new TextEncoder().encode(clamped)
    const bare = toBase64Url(bytes)
    try {
        const compressed =
            COMPRESSED_PREFIX + toBase64Url(await deflateRaw(bytes))
        return compressed.length <= bare.length ? compressed : bare
    } catch {
        return bare
    }
}

/** Decode a `?s=` payload back to Mermaid source, or null if invalid. */
export async function decodeSource(encoded: string): Promise<string | null> {
    if (!encoded) return null
    try {
        if (encoded.startsWith(COMPRESSED_PREFIX)) {
            const compressed = fromBase64Url(encoded.slice(COMPRESSED_PREFIX.length))
            const inflated = await inflateRaw(compressed)
            if (!inflated) return null
            return clampSource(new TextDecoder().decode(inflated))
        }
        if (encoded.length > MAX_BARE_PAYLOAD_CHARS) return null
        const bytes = fromBase64Url(encoded)
        return clampSource(new TextDecoder().decode(bytes))
    } catch {
        return null
    }
}

export function readEncodedFromUrl(url: URL): string {
    return url.searchParams.get(SHARE_PARAM) ?? ''
}

export function writeEncodedToUrl(url: URL, encoded: string): URL {
    const next = new URL(url.href)
    if (encoded) next.searchParams.set(SHARE_PARAM, encoded)
    else next.searchParams.delete(SHARE_PARAM)
    next.hash = ''
    return next
}

export async function buildShareUrl(baseHref: string, source: string): Promise<string> {
    return writeEncodedToUrl(new URL(baseHref), await encodeSource(source)).toString()
}
