import assert from 'node:assert/strict'
import {describe, it} from 'node:test'
import {
    buildFlowchart,
    buildLayeredArchitecture,
    buildSequence,
    emptyFlowchart,
    emptyLayeredTemplate,
    emptySequence,
} from './builders.ts'
import {formatLabel, toMermaidId} from './sanitize.ts'

describe('toMermaidId', () => {
    it('keeps simple ids', () => {
        assert.equal(toMermaidId('API', 'X'), 'API')
    })

    it('prefixes digit-leading ids', () => {
        assert.equal(toMermaidId('2fa', 'X'), 'n_2fa')
    })

    it('falls back when empty', () => {
        assert.equal(toMermaidId('   ', 'N1'), 'N1')
    })
})

describe('formatLabel', () => {
    it('quotes labels with spaces', () => {
        assert.equal(formatLabel('Web user'), '"Web user"')
    })

    it('leaves plain tokens alone', () => {
        assert.equal(formatLabel('API'), 'API')
    })
})

describe('buildFlowchart', () => {
    it('emits nodes and labeled edges', () => {
        const source = buildFlowchart(emptyFlowchart())
        assert.match(source, /^flowchart LR\n/)
        assert.match(source, /User\(\[User\]\)/)
        assert.match(source, /API\[\[API\]\]/)
        assert.match(source, /DB\[\(Database\)\]/)
        assert.match(source, /User -->\|HTTPS\| API/)
        assert.match(source, /API -->\|SQL\| DB/)
    })

    it('skips edges with missing endpoints', () => {
        const source = buildFlowchart({
            direction: 'TD',
            nodes: [{id: 'A', label: 'A', shape: 'rect'}],
            edges: [{from: '', to: 'A', label: '', style: 'solid'}],
        })
        assert.equal(source.includes('-->'), false)
    })
})

describe('buildSequence', () => {
    it('emits participants and messages', () => {
        const source = buildSequence(emptySequence())
        assert.match(source, /^sequenceDiagram\n/)
        assert.match(source, /participant Client as Client/)
        assert.match(source, /Client->>API: Request \+ token/)
        assert.match(source, /Auth-->>API: Claims/)
    })
})

describe('buildLayeredArchitecture', () => {
    it('fills template fields into subgraphs', () => {
        const source = buildLayeredArchitecture({
            ...emptyLayeredTemplate(),
            client: 'Mobile user',
            data: 'Postgres',
        })
        assert.match(source, /Web\(\["Mobile user"\]\)/)
        assert.match(source, /DB\[\(Postgres\)\]/)
        assert.match(source, /Web --> GW/)
    })
})
