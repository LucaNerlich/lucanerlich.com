import assert from 'node:assert/strict'
import {describe, it} from 'node:test'
import {clearDemoKey, storageStatus} from './storage-demo.ts'

const working = {removeItem() {}}
const blocked = {
    removeItem() {
        throw new Error('blocked')
    },
}

describe('storage demo partial availability', () => {
    it('reports partial storage availability instead of a write failure', () => {
        assert.equal(storageStatus(true, true), 'ok')
        assert.equal(storageStatus(true, false), 'partial')
        assert.equal(storageStatus(false, true), 'partial')
        assert.equal(storageStatus(false, false), 'blocked')
    })

    it('clears each available store key independently', () => {
        assert.equal(clearDemoKey(working, 'k'), true)
        assert.equal(clearDemoKey(null, 'k'), false)
        assert.equal(clearDemoKey(blocked, 'k'), false)
    })
})
