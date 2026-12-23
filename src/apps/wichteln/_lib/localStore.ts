import {getStorage, removeStorage, setStorage} from '../../../lib/storage'

const inMemoryStore = new Map<string, string>()

// Keys whose latest write never reached the durable store (quota exceeded, or no
// store at all server-side). Only these may be served from the mirror ahead of
// localStorage; a successful durable write always wins a read.
const unsyncedKeys = new Set<string>()

export function getItem<T>(key: string): T | null {
    if (unsyncedKeys.has(key)) {
        const mirror = inMemoryStore.get(key)
        if (mirror !== undefined) {
            try {
                return JSON.parse(mirror) as T
            } catch {
                return null
            }
        }
    }

    const item = getStorage(key)
    if (item !== null) {
        try {
            return JSON.parse(item) as T
        } catch {
            return null
        }
    }

    return null
}

/**
 * Persist a value, mirroring it in memory as a fallback.
 *
 * @returns `true` only when the durable write succeeded. `false` means the value
 * lives in the mirror for this session only and will not survive a reload, which
 * callers that show user data must surface.
 */
export function setItem<T>(key: string, value: T): boolean {
    const serialized = JSON.stringify(value)
    inMemoryStore.set(key, serialized)

    if (setStorage(key, serialized)) {
        unsyncedKeys.delete(key)
        return true
    }
    // The mirror is the only place this write landed.
    unsyncedKeys.add(key)
    return false
}

export function removeItem(key: string): void {
    inMemoryStore.delete(key)
    unsyncedKeys.delete(key)
    removeStorage(key)
}

if (typeof window !== 'undefined') {
    window.addEventListener('storage', (event: StorageEvent) => {
        if (event.key === null) {
            inMemoryStore.clear()
            unsyncedKeys.clear()
        } else {
            inMemoryStore.delete(event.key)
            unsyncedKeys.delete(event.key)
        }
    })
}
