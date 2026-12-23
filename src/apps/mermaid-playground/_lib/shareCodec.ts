/**
 * Encode / decode Mermaid source for `?s=` share links.
 *
 * Format mirrors splitter loosely:
 * - `z.` + base64url(deflate-raw(utf8)) preferred
 * - bare base64url(utf8) fallback when CompressionStream is missing
 */

import {
    COMPRESSED_PREFIX as SHARED_COMPRESSED_PREFIX,
    SHARE_PARAM as SHARED_SHARE_PARAM,
    deflateRaw,
    fromBase64Url,
    inflateRaw,
    readEncodedFromUrl,
    toBase64Url,
    writeEncodedToUrl,
} from '../../../lib/payload-codec'

export const SHARE_PARAM = SHARED_SHARE_PARAM
export const COMPRESSED_PREFIX = SHARED_COMPRESSED_PREFIX
export {readEncodedFromUrl, writeEncodedToUrl}

const MAX_SOURCE_CHARS = 100_000
const MAX_INFLATED_BYTES = MAX_SOURCE_CHARS * 4
const MAX_PAYLOAD_CHARS = Math.ceil((MAX_INFLATED_BYTES * 4) / 3) + 16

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
    if (encoded.length > MAX_PAYLOAD_CHARS) return null
    try {
        if (encoded.startsWith(COMPRESSED_PREFIX)) {
            const compressed = fromBase64Url(encoded.slice(COMPRESSED_PREFIX.length))
            const inflated = await inflateRaw(compressed, MAX_INFLATED_BYTES)
            if (!inflated) return null
            return clampSource(new TextDecoder().decode(inflated))
        }
        const bytes = fromBase64Url(encoded)
        return clampSource(new TextDecoder().decode(bytes))
    } catch {
        return null
    }
}

export async function buildShareUrl(baseHref: string, source: string): Promise<string> {
    return writeEncodedToUrl(new URL(baseHref), await encodeSource(source)).toString()
}
