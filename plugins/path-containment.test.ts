import assert from 'node:assert/strict'
import {describe, it} from 'node:test'
import path from 'node:path'
import {isInsideDir} from './path-containment.ts'

describe('isInsideDir', () => {
    it('accepts root, children and dot-dot-prefixed filenames inside', () => {
        const root = path.join(path.sep, 'root')
        assert.equal(isInsideDir(root, root), true)
        assert.equal(isInsideDir(root, path.join(root, 'child')), true)
        assert.equal(isInsideDir(root, path.join(root, '..hidden')), true)
    })

    it('rejects parent escapes and sibling prefixes', () => {
        const root = path.join(path.sep, 'root')
        assert.equal(isInsideDir(root, path.join(root, '..')), false)
        assert.equal(isInsideDir(root, path.join(root, '..', 'escape')), false)
        assert.equal(isInsideDir(root, path.join(path.sep, 'root-other', 'x')), false)
    })
})
