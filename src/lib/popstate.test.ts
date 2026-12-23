import assert from 'node:assert/strict'
import {describe, it} from 'node:test'
import {planPopState} from './popstate.ts'

describe('planPopState', () => {
    it('keeps same-pathname navigation from fetching or remounting', () => {
        assert.deepEqual(
            planPopState({pathname: '/a', hash: ''}, '/a', '', true),
            {kind: 'same', nextHash: null},
        )
        assert.deepEqual(
            planPopState({pathname: '/a', hash: ''}, '/a', '#section', true),
            {kind: 'same', nextHash: '#section'},
        )
    })

    it('fetches cross-page history for known pages and updates unknown routes', () => {
        assert.deepEqual(
            planPopState({pathname: '/a', hash: ''}, '/b', '', true),
            {kind: 'fetch'},
        )
        assert.deepEqual(
            planPopState({pathname: '/a', hash: ''}, '/missing', '', false),
            {kind: 'other'},
        )
    })
})
