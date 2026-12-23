import assert from 'node:assert/strict'
import {describe, it} from 'node:test'
import {MAX_CENTS} from './types'
import {centsToInput, toCents} from './money'

describe('money cents boundaries', () => {
    it('formats integer cents without float rounding', () => {
        assert.equal(centsToInput(7914000619329990), '79140006193299.90')
        assert.equal(centsToInput(MAX_CENTS), `${Math.floor(MAX_CENTS / 100)}.${String(MAX_CENTS % 100).padStart(2, '0')}`)
        assert.equal(centsToInput(101), '1.01')
        assert.equal(centsToInput(-101), '-1.01')
    })

    it('caps toCents at MAX_CENTS', () => {
        assert.equal(toCents('1.00'), 100)
        assert.equal(toCents(`${Math.floor(MAX_CENTS / 100)}.${String(MAX_CENTS % 100).padStart(2, '0')}`), MAX_CENTS)
        assert.equal(toCents('90071992547409.91'), null)
    })
})
