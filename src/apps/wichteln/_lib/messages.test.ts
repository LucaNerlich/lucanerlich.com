import assert from 'node:assert/strict'
import {describe, it} from 'node:test'
import {createMessages} from './messages'

describe('wichteln duplicate-name message', () => {
    it('does not double-quote joined names in either locale', () => {
        for (const locale of ['en', 'de'] as const) {
            const text = createMessages(locale).t('errorDuplicateNames', {
                names: '"Anna", "Bob"',
            })
            assert.match(text, /"Anna", "Bob"/)
            assert.doesNotMatch(text, /""/)
        }
    })
})
