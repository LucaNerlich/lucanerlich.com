export type StorageStatus = 'blocked' | 'partial' | 'ok'

export function storageStatus(localAvailable: boolean, sessionAvailable: boolean): StorageStatus {
    if (!localAvailable && !sessionAvailable) return 'blocked'
    if (!localAvailable || !sessionAvailable) return 'partial'
    return 'ok'
}

export function clearDemoKey(
    store: Pick<Storage, 'removeItem'> | null,
    key: string,
): boolean {
    if (!store) return false
    try {
        store.removeItem(key)
        return true
    } catch {
        return false
    }
}
