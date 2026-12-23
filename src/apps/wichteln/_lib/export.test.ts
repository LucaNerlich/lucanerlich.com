import {describe, it} from 'node:test'
import assert from 'node:assert/strict'
import {generateMarkdown, generateMarkdownForGiver} from './export'
import type {Assignment, Participant} from './types'

function makeParticipants(overrides: Partial<Participant>[] = []): Participant[] {
    return overrides.map((override, i) => ({
        id: override.id ?? `id-${i}`,
        name: override.name ?? `Participant ${i}`,
        profileUrl: override.profileUrl ?? '',
    }))
}

describe('generateMarkdown', () => {
    it('includes the header, a timestamp and the assignments', () => {
        const participants = makeParticipants([
            {id: 'a', name: 'Alice'},
            {id: 'b', name: 'Bob'},
        ])
        const assignments: Assignment[] = [
            {giverId: 'a', receiverId: 'b'},
            {giverId: 'b', receiverId: 'a'},
        ]
        const result = generateMarkdown(participants, assignments)
        assert.match(result, /^# Wichteln results/)
        assert.match(result, /Created on: /)
        assert.ok(result.includes('**Alice** → **Bob**'))
        assert.ok(result.includes('**Bob** → **Alice**'))
    })

    it('uses German copy when asked', () => {
        const participants = makeParticipants([
            {id: 'a', name: 'Alice'},
            {id: 'b', name: 'Bob'},
        ])
        const result = generateMarkdown(
            participants,
            [{giverId: 'a', receiverId: 'b'}],
            'de',
        )
        assert.match(result, /^# Wichteln Ergebnisse/)
        assert.match(result, /Erstellt am: /)
    })

    it('includes the receiver profile URL when available', () => {
        const participants = makeParticipants([
            {id: 'a', name: 'Alice'},
            {id: 'b', name: 'Bob', profileUrl: 'https://www.gog.com/u/e_Lap'},
        ])
        const result = generateMarkdown(participants, [{giverId: 'a', receiverId: 'b'}])
        assert.ok(result.includes('Profile: https://www.gog.com/u/e\\_Lap'))
    })

    it('omits the profile when the receiver has none', () => {
        const participants = makeParticipants([
            {id: 'a', name: 'Alice'},
            {id: 'b', name: 'Bob'},
        ])
        const result = generateMarkdown(participants, [{giverId: 'a', receiverId: 'b'}])
        assert.ok(!result.includes('Profile:'))
    })

    it('skips assignments whose participant is missing', () => {
        const participants = makeParticipants([{id: 'a', name: 'Alice'}])
        const result = generateMarkdown(participants, [{giverId: 'a', receiverId: 'missing'}])
        assert.ok(!result.includes('Alice'))
    })

    it('escapes markdown metacharacters and newlines in names', () => {
        const participants = makeParticipants([
            {id: 'a', name: 'Bob [Star] *Gamer*_01\nSmith'},
            {id: 'b', name: 'Alice (Test)'},
        ])
        const result = generateMarkdown(participants, [{giverId: 'a', receiverId: 'b'}])
        assert.ok(result.includes('Bob \\[Star\\] \\*Gamer\\*\\_01 Smith'))
        assert.ok(result.includes('Alice \\(Test\\)'))
    })

    it('escapes angle brackets and other inline syntax in names', () => {
        const participants = makeParticipants([
            {id: 'a', name: '<img src=x onerror=alert(1)>'},
            {id: 'b', name: 'Alice | Bob ~ Carol'},
        ])
        const result = generateMarkdown(participants, [{giverId: 'a', receiverId: 'b'}])
        assert.ok(result.includes('\\<img src=x onerror=alert\\(1\\)\\>'))
        assert.ok(result.includes('Alice \\| Bob \\~ Carol'))
    })

    it('handles empty assignments', () => {
        const participants = makeParticipants([{id: 'a', name: 'Alice'}])
        const result = generateMarkdown(participants, [])
        assert.match(result, /^# Wichteln results/)
        assert.ok(!result.includes('**Alice**'))
    })
})

describe('generateMarkdownForGiver', () => {
    it('contains only the giver assignment', () => {
        const participants = makeParticipants([
            {id: 'a', name: 'Alice'},
            {id: 'b', name: 'Bob'},
            {id: 'c', name: 'Charlie'},
        ])
        const assignments: Assignment[] = [
            {giverId: 'a', receiverId: 'b'},
            {giverId: 'b', receiverId: 'c'},
            {giverId: 'c', receiverId: 'a'},
        ]

        const result = generateMarkdownForGiver(participants, assignments, 'a')
        assert.ok(result.includes('**Bob**'))
        assert.ok(!result.includes('Charlie'))
        assert.ok(!result.includes('**Alice** →'))
    })

    it('returns an empty string when the giver has no assignment', () => {
        const participants = makeParticipants([{id: 'a', name: 'Alice'}])
        assert.equal(generateMarkdownForGiver(participants, [], 'a'), '')
    })
})
