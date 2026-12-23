/** Fail-soft localStorage access for UI state; never throws. */
export function getStorage(key: string): string | null {
    if (typeof window === 'undefined') return null
    try {
        return window.localStorage.getItem(key)
    } catch {
        return null
    }
}

export function setStorage(key: string, value: string): boolean {
    if (typeof window === 'undefined') return false
    try {
        window.localStorage.setItem(key, value)
        return true
    } catch {
        return false
    }
}

export function removeStorage(key: string): boolean {
    if (typeof window === 'undefined') return false
    try {
        window.localStorage.removeItem(key)
        return true
    } catch {
        return false
    }
}
