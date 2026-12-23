import {describe, it} from 'node:test'
import assert from 'node:assert/strict'
import {downloadMarkdown} from './export'

describe('downloadMarkdown', () => {
    it('defers blob URL revocation until after the download task', () => {
        const globals = globalThis as unknown as {
            window?: unknown
            document?: unknown
        }
        const savedWindow = globals.window
        const savedDocument = globals.document
        const savedCreate = URL.createObjectURL
        const savedRevoke = URL.revokeObjectURL
        const calls: string[] = []
        let scheduled: (() => void) | undefined

        globals.window = {
            setTimeout: (callback: () => void) => {
                scheduled = callback
            },
        }
        globals.document = {
            createElement: () => ({
                click: () => calls.push('click'),
            }),
        }
        URL.createObjectURL = () => 'blob:test'
        URL.revokeObjectURL = () => {
            calls.push('revoke')
        }

        try {
            downloadMarkdown(
                [
                    {id: 'a', name: 'Alice', profileUrl: ''},
                    {id: 'b', name: 'Bob', profileUrl: ''},
                ],
                [{giverId: 'a', receiverId: 'b'}],
            )
            assert.deepEqual(calls, ['click'])
            assert.ok(scheduled, 'revoke must be deferred')
            scheduled()
            assert.deepEqual(calls, ['click', 'revoke'])
        } finally {
            globals.window = savedWindow
            globals.document = savedDocument
            URL.createObjectURL = savedCreate
            URL.revokeObjectURL = savedRevoke
        }
    })
})
