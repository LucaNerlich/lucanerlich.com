/**
 * Encode / decode Mermaid source for `?s=` share links.
 *
 * Format mirrors splitter loosely:
 * - `z.` + base64url(deflate-raw(utf8)) preferred
 * - bare base64url(utf8) fallback when CompressionStream is missing
 */

import {decodePayload, encodePayload} from '../../../lib/payload-codec'

export {
    COMPRESSED_PREFIX,
    SHARE_PARAM,
    readEncodedFromUrl,
    writeEncodedToUrl,
} from '../../../lib/payload-codec'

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
    return encodePayload(clamped, true)
}

/** Decode a `?s=` payload back to Mermaid source, or null if invalid. */
export async function decodeSource(encoded: string): Promise<string | null> {
    if (!encoded) return null
    if (encoded.length > MAX_PAYLOAD_CHARS) return null
    const source = await decodePayload(encoded, MAX_INFLATED_BYTES)
    return source === null ? null : clampSource(source)
}
