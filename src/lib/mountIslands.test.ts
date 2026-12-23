import assert from 'node:assert/strict'
import {describe, it} from 'node:test'
import {mountIslands} from './mountIslands.ts'

describe('mountIslands', () => {
    it('continues after a rejected loader and reports the failure', async () => {
        const mounted: string[] = []
        const errors: string[] = []
        await mountIslands(
            [{name: 'broken'}, {name: 'working'}],
            {
                load: async (name) => {
                    if (name === 'broken') throw new Error('chunk failed')
                    return 'component'
                },
                mount: (item) => mounted.push(item.name),
                onError: (name) => errors.push(name),
            },
        )
        assert.deepEqual(errors, ['broken'])
        assert.deepEqual(mounted, ['working'])
    })
})
