import {describe, it} from 'node:test'
import assert from 'node:assert/strict'
import {shuffleAndAssign} from './shuffle'
import type {Participant} from './types'

function makeParticipants(names: string[]): Participant[] {
    return names.map((name) => ({
        id: crypto.randomUUID(),
        name,
        profileUrl: '',
    }))
}

describe('shuffleAndAssign', () => {
    it('returns correct number of assignments', () => {
        const participants = makeParticipants(['Alice', 'Bob', 'Charlie'])
        assert.equal(shuffleAndAssign(participants).length, 3)
    })

    it('creates a circular derangement (no self-assignments)', () => {
        const participants = makeParticipants(['Alice', 'Bob', 'Charlie', 'Diana'])
        const result = shuffleAndAssign(participants)
        for (const assignment of result) {
            assert.notEqual(assignment.giverId, assignment.receiverId)
        }
    })

    it('every participant appears exactly once as giver and receiver', () => {
        const participants = makeParticipants(['Alice', 'Bob', 'Charlie'])
        const result = shuffleAndAssign(participants)
        const expectedIds = participants.map((p) => p.id).sort()
        assert.deepEqual(
            result.map((a) => a.giverId).sort(),
            expectedIds,
        )
        assert.deepEqual(
            result.map((a) => a.receiverId).sort(),
            expectedIds,
        )
    })

    it('creates a single cycle (no disjoint subsets)', () => {
        const participants = makeParticipants(['Alice', 'Bob', 'Charlie', 'Diana'])
        const result = shuffleAndAssign(participants)

        const assignmentMap = new Map(result.map((a) => [a.giverId, a.receiverId]))
        const visited = new Set<string>()
        let current = participants[0].id
        for (let i = 0; i < participants.length; i++) {
            visited.add(current)
            const next = assignmentMap.get(current)
            assert.ok(next)
            current = next
        }
        assert.equal(visited.size, participants.length)
    })

    it('throws for less than 2 participants', () => {
        assert.throws(() => shuffleAndAssign(makeParticipants([])), /Need at least 2 participants/)
        assert.throws(
            () => shuffleAndAssign(makeParticipants(['Alice'])),
            /Need at least 2 participants/,
        )
    })

    it('handles 2 participants correctly', () => {
        const participants = makeParticipants(['Alice', 'Bob'])
        const result = shuffleAndAssign(participants)
        assert.equal(result.length, 2)
        assert.equal(result[0].giverId, result[1].receiverId)
        assert.equal(result[0].receiverId, result[1].giverId)
    })

    it('produces different results across runs (probabilistic)', () => {
        const participants = makeParticipants(['Alice', 'Bob', 'Charlie', 'Diana'])
        const results = new Set<string>()
        for (let i = 0; i < 20; i++) {
            results.add(JSON.stringify(shuffleAndAssign(participants)))
        }
        assert.ok(results.size > 1)
    })
})
