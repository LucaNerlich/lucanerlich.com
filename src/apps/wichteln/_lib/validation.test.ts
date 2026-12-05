import {describe, it} from 'node:test'
import assert from 'node:assert/strict'
import {
    findDuplicateNames,
    validateName,
    validateProfileUrl,
    validateUniqueName,
} from './validation'

describe('validateName', () => {
    it('accepts a valid name', () => {
        assert.equal(validateName('Alice'), null)
    })

    it('rejects empty and whitespace-only names', () => {
        assert.equal(validateName(''), 'errorNameEmpty')
        assert.equal(validateName('   '), 'errorNameEmpty')
    })

    it('rejects a single character', () => {
        assert.equal(validateName('A'), 'errorNameTooShort')
    })

    it('rejects names longer than 100 characters', () => {
        assert.equal(validateName('A'.repeat(101)), 'errorNameTooLong')
        assert.equal(validateName('A'.repeat(100)), null)
    })

    it('trims whitespace before validation', () => {
        assert.equal(validateName('  Alice  '), null)
    })
})

describe('validateProfileUrl', () => {
    it('accepts an empty optional field', () => {
        assert.equal(validateProfileUrl(''), null)
        assert.equal(validateProfileUrl('   '), null)
    })

    it('accepts Steam and GOG URLs', () => {
        assert.equal(validateProfileUrl('https://steamcommunity.com/id/testuser'), null)
        assert.equal(validateProfileUrl('https://store.steampowered.com/app/12345'), null)
        assert.equal(validateProfileUrl('https://www.gog.com/u/e_Lap'), null)
        assert.equal(validateProfileUrl('https://gog.com/u/e_Lap'), null)
    })

    it('rejects malformed URLs', () => {
        assert.equal(validateProfileUrl('not-a-url'), 'errorProfileInvalid')
    })

    it('rejects non-Steam/GOG hosts', () => {
        assert.equal(validateProfileUrl('https://example.com/profile'), 'errorProfileHost')
    })

    it('rejects non-http protocols', () => {
        assert.equal(validateProfileUrl('javascript:alert(1)'), 'errorProfileProtocol')
        assert.equal(
            validateProfileUrl('ftp://steamcommunity.com/id/test'),
            'errorProfileProtocol',
        )
    })
})

describe('validateUniqueName', () => {
    it('returns null for a new unique name', () => {
        assert.equal(validateUniqueName(['Alice', 'Bob'], 'Charlie'), null)
        assert.equal(validateUniqueName([], 'Alice'), null)
    })

    it('rejects an exact duplicate (case-insensitive, trimmed)', () => {
        assert.equal(validateUniqueName(['Alice', 'Bob'], '  alice '), 'errorNameTaken')
    })

    it('treats NFC and NFD spellings as duplicates', () => {
        assert.equal(validateUniqueName(['Änne'], 'A\u0308nne'), 'errorNameTaken')
    })
})

describe('findDuplicateNames', () => {
    it('returns nothing for unique names', () => {
        assert.deepEqual(findDuplicateNames(['Alice', 'Bob']), [])
        assert.deepEqual(findDuplicateNames([]), [])
    })

    it('finds duplicates case-insensitively and trimmed, in first-seen order', () => {
        assert.deepEqual(findDuplicateNames(['Anna', 'Bob', ' anna ', 'Bob']), [
            'Anna',
            'Bob',
        ])
    })

    it('treats NFC and NFD spellings of the same name as duplicates', () => {
        assert.deepEqual(findDuplicateNames(['Änne', 'A\u0308nne']), ['Änne'])
    })
})
