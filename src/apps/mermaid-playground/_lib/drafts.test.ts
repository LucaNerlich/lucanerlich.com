import {describe, it} from 'node:test'
import assert from 'node:assert/strict'

const data = new Map<string, string>()
let failWrites = false
const localStorage = {
    getItem: (key: string) => (data.has(key) ? data.get(key)! : null),
    setItem: (key: string, value: string) => {
        if (failWrites) throw new Error('quota exceeded')
        data.set(key, value)
    },
    removeItem: (key: string) => data.delete(key),
}
const globals = globalThis as unknown as Record<string, unknown>
globals.window = {localStorage}

const {DRAFTS_STORAGE_KEY, saveNamedDraft, listNamedDrafts, deleteNamedDraft} = await import('./drafts.ts')
const {setStorage, getStorage} = await import('../../../lib/storage.ts')

describe('named drafts and fail-soft storage', () => {
    it('saves, lists and deletes drafts normally', () => {
        data.clear()
        failWrites = false
        const saved = saveNamedDraft('Trip', 'flowchart LR\n  A --> B')
        assert.ok(saved)
        assert.equal(listNamedDrafts().length, 1)
        assert.equal(deleteNamedDraft(saved!.id), true)
        assert.equal(listNamedDrafts().length, 0)
    })

    it('returns failure instead of throwing when writes are blocked', () => {
        failWrites = true
        assert.equal(setStorage('k', 'v'), false)
        assert.equal(getStorage('k'), null)
        assert.equal(saveNamedDraft('Blocked', 'flowchart LR'), null)
        assert.equal(deleteNamedDraft('missing'), false)
        failWrites = false
    })

    it('refuses a 13th draft instead of evicting an existing one', () => {
        data.clear()
        failWrites = false
        for (let i = 0; i < 12; i += 1) {
            assert.ok(saveNamedDraft(`Draft ${i}`, `flowchart LR\n  A${i} --> B`))
        }
        assert.equal(saveNamedDraft('Overflow', 'flowchart LR\n  X --> Y'), null)
        const names = listNamedDrafts().map((draft) => draft.name).sort()
        assert.equal(names.length, 12)
        assert.ok(names.includes('Draft 0'))
        assert.ok(!names.includes('Overflow'))
    })

    it('replaces out-of-range timestamps when normalizing stored drafts', () => {
        data.clear()
        data.set(
            DRAFTS_STORAGE_KEY,
            JSON.stringify({
                drafts: [
                    {id: 'bad', name: 'Bad date', source: 'flowchart LR', updatedAt: 1e20},
                ],
            }),
        )
        const [draft] = listNamedDrafts()
        assert.ok(draft)
        assert.ok(Number.isFinite(draft.updatedAt))
        assert.ok(Math.abs(draft.updatedAt) <= 8.64e15)
    })
})
