import {describe, it} from 'node:test'
import assert from 'node:assert/strict'
import {parseWichtelnStorage} from './storage'

const validPayload = {
    participants: [
        {id: 'a', name: 'Anna', profileUrl: 'https://steamcommunity.com/id/anna'},
        {id: 'b', name: 'Ben', profileUrl: ''},
    ],
    assignments: [
        {giverId: 'a', receiverId: 'b'},
        {giverId: 'b', receiverId: 'a'},
    ],
}

describe('parseWichtelnStorage', () => {
    it('accepts and normalizes a fully consistent payload', () => {
        const parsed = parseWichtelnStorage(validPayload)
        assert.ok(parsed)
        assert.equal(parsed.participants.length, 2)
        assert.equal(parsed.assignments.length, 2)
    })

    it('accepts empty assignments', () => {
        const parsed = parseWichtelnStorage({...validPayload, assignments: []})
        assert.ok(parsed)
        assert.deepEqual(parsed.assignments, [])
    })

    it('rejects a partial assignment set', () => {
        assert.equal(
            parseWichtelnStorage({
                ...validPayload,
                assignments: [{giverId: 'a', receiverId: 'b'}],
            }),
            null,
        )
    })

    it('migrates legacy participants without ids and with steamProfileUrl', () => {
        const parsed = parseWichtelnStorage({
            participants: [
                {name: 'Anna', steamProfileUrl: 'https://steamcommunity.com/id/anna'},
            ],
            assignments: [],
        })
        assert.ok(parsed)
        assert.equal(parsed.participants.length, 1)
        assert.equal(typeof parsed.participants[0].id, 'string')
        assert.equal(parsed.participants[0].name, 'Anna')
        assert.equal(
            parsed.participants[0].profileUrl,
            'https://steamcommunity.com/id/anna',
        )
    })

    it('rejects non-object payloads', () => {
        assert.equal(parseWichtelnStorage(null), null)
        assert.equal(parseWichtelnStorage('nope'), null)
        assert.equal(parseWichtelnStorage(42), null)
    })

    it('rejects payloads with missing participant or assignment arrays', () => {
        assert.equal(parseWichtelnStorage({participants: [], assignments: 'nope'}), null)
        assert.equal(parseWichtelnStorage({assignments: []}), null)
    })

    it('rejects null or malformed participants', () => {
        assert.equal(
            parseWichtelnStorage({
                participants: [null, {id: 'b', name: 'Ben', profileUrl: ''}],
                assignments: [],
            }),
            null,
        )
        assert.equal(
            parseWichtelnStorage({
                participants: ['anna', {id: 'b', name: 'Ben', profileUrl: ''}],
                assignments: [],
            }),
            null,
        )
        assert.equal(
            parseWichtelnStorage({
                participants: [{id: 'a'}, {id: 'b', name: 'Ben', profileUrl: ''}],
                assignments: [],
            }),
            null,
        )
        assert.equal(
            parseWichtelnStorage({
                participants: [{id: 'a', name: '   ', profileUrl: ''}],
                assignments: [],
            }),
            null,
        )
        assert.equal(
            parseWichtelnStorage({
                participants: [{id: 7, name: 'Anna', profileUrl: ''}],
                assignments: [],
            }),
            null,
        )
    })

    it('rejects duplicate participant ids', () => {
        assert.equal(
            parseWichtelnStorage({
                participants: [
                    {id: 'a', name: 'Anna', profileUrl: ''},
                    {id: 'a', name: 'Ben', profileUrl: ''},
                ],
                assignments: [],
            }),
            null,
        )
    })

    it('rejects malformed assignments', () => {
        assert.equal(
            parseWichtelnStorage({
                participants: validPayload.participants,
                assignments: [null],
            }),
            null,
        )
        assert.equal(
            parseWichtelnStorage({
                participants: validPayload.participants,
                assignments: [{giverId: 'a'}],
            }),
            null,
        )
    })

    it('rejects assignments referencing unknown participant ids', () => {
        assert.equal(
            parseWichtelnStorage({
                participants: validPayload.participants,
                assignments: [{giverId: 'a', receiverId: 'ghost'}],
            }),
            null,
        )
        assert.equal(
            parseWichtelnStorage({
                participants: validPayload.participants,
                assignments: [{giverId: 'ghost', receiverId: 'a'}],
            }),
            null,
        )
    })

    it('rejects a self-assignment', () => {
        assert.equal(
            parseWichtelnStorage({
                participants: validPayload.participants,
                assignments: [{giverId: 'a', receiverId: 'a'}],
            }),
            null,
        )
    })

    it('rejects a participant giving or receiving more than once', () => {
        assert.equal(
            parseWichtelnStorage({
                participants: validPayload.participants,
                assignments: [
                    {giverId: 'a', receiverId: 'b'},
                    {giverId: 'a', receiverId: 'a'},
                ],
            }),
            null,
        )
        assert.equal(
            parseWichtelnStorage({
                participants: [
                    {id: 'a', name: 'Anna', profileUrl: ''},
                    {id: 'b', name: 'Ben', profileUrl: ''},
                    {id: 'c', name: 'Cara', profileUrl: ''},
                ],
                assignments: [
                    {giverId: 'a', receiverId: 'c'},
                    {giverId: 'b', receiverId: 'c'},
                ],
            }),
            null,
        )
    })
})
