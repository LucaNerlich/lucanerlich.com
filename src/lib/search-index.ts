import type { SearchIndex, SearchItem } from './content'

let cachedItems: SearchItem[] | null = null
let inflight: Promise<SearchItem[]> | null = null

function searchIndexUrl(): string {
    return `${import.meta.env.BASE_URL}search-index.json`
}

/**
 * Prefetch the build-time Fuse index (hover/focus on the search trigger).
 * Safe to call repeatedly; shares one in-flight request and session cache.
 */
export function prefetchSearchIndex(): void {
    void loadSearchIndex()
}

/** Fetch (or reuse) the search index items for the palette. */
export function loadSearchIndex(): Promise<SearchItem[]> {
    if (cachedItems) return Promise.resolve(cachedItems)
    if (inflight) return inflight

    inflight = fetch(searchIndexUrl())
        .then((response) => {
            if (!response.ok) {
                throw new Error(`Search index request failed (${response.status})`)
            }
            return response.json() as Promise<SearchIndex>
        })
        .then((index) => {
            cachedItems = index.items
            return index.items
        })
        .finally(() => {
            inflight = null
        })

    return inflight
}

/** Test helper: clear the module session cache. */
export function clearSearchIndexCache(): void {
    cachedItems = null
    inflight = null
}
