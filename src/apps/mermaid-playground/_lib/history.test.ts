import assert from 'node:assert/strict'
import {describe, it} from 'node:test'
import {
    HISTORY_LIMIT,
    canRedo,
    canUndo,
    createHistory,
    currentEntry,
    pushEntry,
    redo,
    undo,
} from './history.ts'

describe('source history', () => {
    it('starts with one entry', () => {
        const history = createHistory('a')
        assert.equal(currentEntry(history), 'a')
        assert.equal(canUndo(history), false)
        assert.equal(canRedo(history), false)
    })

    it('pushes distinct entries and supports undo/redo', () => {
        let history = createHistory('a')
        history = pushEntry(history, 'b')
        history = pushEntry(history, 'c')
        assert.equal(currentEntry(history), 'c')
        assert.equal(canUndo(history), true)

        history = undo(history)
        assert.equal(currentEntry(history), 'b')
        history = undo(history)
        assert.equal(currentEntry(history), 'a')
        assert.equal(canUndo(history), false)

        history = redo(history)
        assert.equal(currentEntry(history), 'b')
        assert.equal(canRedo(history), true)
    })

    it('truncates the redo branch on a new push', () => {
        let history = createHistory('a')
        history = pushEntry(history, 'b')
        history = pushEntry(history, 'c')
        history = undo(history)
        history = pushEntry(history, 'd')
        assert.equal(currentEntry(history), 'd')
        assert.equal(canRedo(history), false)
        assert.deepEqual(history.entries, ['a', 'b', 'd'])
    })

    it('ignores duplicate commits', () => {
        let history = createHistory('a')
        history = pushEntry(history, 'a')
        assert.deepEqual(history.entries, ['a'])
    })

    it('caps stack length', () => {
        let history = createHistory('0')
        for (let i = 1; i <= HISTORY_LIMIT + 5; i += 1) {
            history = pushEntry(history, String(i))
        }
        assert.equal(history.entries.length, HISTORY_LIMIT)
        assert.equal(currentEntry(history), String(HISTORY_LIMIT + 5))
    })
})
