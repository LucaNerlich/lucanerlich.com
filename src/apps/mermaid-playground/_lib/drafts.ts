/**
 * Named local draft slots for the Mermaid playground.
 * Autosave (`persist.ts`) remains the live "my draft"; these are explicit saves.
 */

export const DRAFTS_STORAGE_KEY = 'lucanerlich-mermaid-playground:drafts:v1'
export const MAX_NAMED_DRAFTS = 12
export const MAX_DRAFT_NAME_CHARS = 48

export type NamedDraft = {
    id: string
    name: string
    source: string
    updatedAt: number
}

type StoredDrafts = {
    drafts?: unknown
}

function newId(): string {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
        return crypto.randomUUID()
    }
    return `d_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

function clampName(name: string): string {
    const trimmed = name.trim().replace(/\s+/g, ' ')
    return trimmed.slice(0, MAX_DRAFT_NAME_CHARS) || 'Untitled draft'
}

function normalizeDraft(value: unknown): NamedDraft | null {
    if (!value || typeof value !== 'object') return null
    const record = value as Record<string, unknown>
    if (typeof record.id !== 'string' || !record.id) return null
    if (typeof record.source !== 'string') return null
    if (typeof record.name !== 'string') return null
    const updatedAt =
        typeof record.updatedAt === 'number' && Number.isFinite(record.updatedAt)
            ? record.updatedAt
            : Date.now()
    return {
        id: record.id,
        name: clampName(record.name),
        source: record.source,
        updatedAt,
    }
}

export function listNamedDrafts(): NamedDraft[] {
    try {
        const raw = getStorage(DRAFTS_STORAGE_KEY)
        if (!raw) return []
        const parsed = JSON.parse(raw) as StoredDrafts
        if (!Array.isArray(parsed.drafts)) return []
        return parsed.drafts
            .map(normalizeDraft)
            .filter((draft): draft is NamedDraft => draft !== null)
            .sort((a, b) => b.updatedAt - a.updatedAt)
            .slice(0, MAX_NAMED_DRAFTS)
    } catch {
        return []
    }
}

import {getStorage, setStorage} from '../../../lib/storage'

function writeDrafts(drafts: NamedDraft[]): boolean {
    const clipped = drafts
        .slice()
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, MAX_NAMED_DRAFTS)
    return setStorage(
        DRAFTS_STORAGE_KEY,
        JSON.stringify({drafts: clipped}),
    )
}

export function saveNamedDraft(
    name: string,
    source: string,
    existingId?: string,
): NamedDraft | null {
    const drafts = listNamedDrafts()
    const now = Date.now()
    if (existingId) {
        const index = drafts.findIndex((draft) => draft.id === existingId)
        if (index >= 0) {
            const next: NamedDraft = {
                id: existingId,
                name: clampName(name),
                source,
                updatedAt: now,
            }
            drafts[index] = next
            return writeDrafts(drafts) ? next : null
        }
    }
    const created: NamedDraft = {
        id: newId(),
        name: clampName(name),
        source,
        updatedAt: now,
    }
    return writeDrafts([created, ...drafts]) ? created : null
}

export function deleteNamedDraft(id: string): boolean {
    return writeDrafts(listNamedDrafts().filter((draft) => draft.id !== id))
}

export function getNamedDraft(id: string): NamedDraft | null {
    return listNamedDrafts().find((draft) => draft.id === id) ?? null
}
