import assert from 'node:assert/strict'
import {describe, it} from 'node:test'
import {MAX_CENTS, MAX_TOTAL_CENTS} from './types'
import {centsToInput, formatMoney, toCents} from './money'
import {exportCsv, importJson} from './io'
import {decodeState} from './urlState'

const fileWith = (state: object) => JSON.stringify({format: 'lucanerlich.splitter', version: 2, state})

describe('money cap boundaries', () => {
    it('caps input at MAX_CENTS', () => {
        assert.equal(toCents(centsToInput(MAX_CENTS)), MAX_CENTS)
        assert.equal(toCents(centsToInput(MAX_CENTS + 1)), null)
    })

    it('rejects MAX_CENTS + 1 through import and share decode', async () => {
        const state = {
            v: 2,
            currency: 'EUR',
            people: [{id: 'a', name: 'A'}, {id: 'b', name: 'B'}],
            expenses: [{
                id: 'e1',
                description: 'x',
                cents: MAX_CENTS + 1,
                paidBy: 'a',
                participants: ['a', 'b'],
                split: {mode: 'equal'},
            }],
            paidTransferKeys: [],
        }
        assert.equal(await importJson(fileWith(state)), null)
        const wire = [3, 'EUR', [['a', 'A'], ['b', 'B']], [['e1', 'x', MAX_CENTS + 1, 0, [0, 1], 'eq']], []]
        const encoded = Buffer.from(JSON.stringify(wire)).toString('base64url')
        const decoded = await decodeState(encoded)
        assert.equal(decoded?.expenses.length, 0)
    })

    it('allows paid transfer keys up to MAX_TOTAL_CENTS and keeps them on import', async () => {
        const transferCents = MAX_CENTS + 1
        const state = {
            v: 2,
            currency: 'EUR',
            people: [{id: 'a', name: 'A'}, {id: 'b', name: 'B'}],
            expenses: [{
                id: 'e1',
                description: 'x',
                cents: 100,
                paidBy: 'a',
                participants: ['a', 'b'],
                split: {mode: 'equal'},
            }],
            paidTransferKeys: [`a|b|${transferCents}`],
        }
        const imported = await importJson(fileWith(state))
        assert.equal(imported?.paidTransferKeys[0], `a|b|${transferCents}`)
        assert.ok(transferCents <= MAX_TOTAL_CENTS)
    })

    it('formats display and CSV output in sync at the cap', () => {
        const cents = MAX_CENTS - (MAX_CENTS % 100) + 99
        const state = {v: 2, currency: 'EUR', people: [{id: 'a', name: 'A'}, {id: 'b', name: 'B'}], expenses: [{id: 'e1', description: 'big', cents, paidBy: 'a', participants: ['a', 'b'], split: {mode: 'equal'}}], paidTransferKeys: []}
        assert.match(exportCsv(state), new RegExp(`"?big"?,${centsToInput(cents).replace('.', '\\.')},`))
        assert.match(formatMoney(cents, 'EUR'), /99\D*$/)
    })
})
