import assert from 'node:assert/strict'
import {describe, it} from 'node:test'
import type {AppState} from './types'
import {summarize} from './settlement'

describe('summarize safe cent sums', () => {
    it('rejects a session whose paid total exceeds safe integers', () => {
        const cents = 9007199254740991
        const expense = {
            id: 'e',
            description: 'big',
            cents,
            paidBy: 'a',
            participants: ['a', 'b'],
            split: {mode: 'equal'} as const,
        }
        const state: AppState = {
            v: 2,
            currency: 'EUR',
            people: [
                {id: 'a', name: 'A'},
                {id: 'b', name: 'B'},
            ],
            expenses: [
                {...expense, id: 'e1'},
                {...expense, id: 'e2'},
                {...expense, id: 'e3'},
            ],
            paidTransferKeys: [],
        }
        assert.throws(() => summarize(state), /safe integer cent range/)
    })
})
