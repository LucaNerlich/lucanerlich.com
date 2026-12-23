import assert from 'node:assert/strict'
import {describe, it} from 'node:test'
import {createNavSequence} from './navSequence.ts'

describe('createNavSequence', () => {
    it('tracks only the latest navigation request', () => {
        const sequence = createNavSequence()
        const first = sequence.next()
        assert.equal(sequence.isCurrent(first), true)
        const second = sequence.next()
        assert.equal(sequence.isCurrent(first), false)
        assert.equal(sequence.isCurrent(second), true)
    })
})
