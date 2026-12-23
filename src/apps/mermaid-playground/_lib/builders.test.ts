import assert from 'node:assert/strict'
import {describe, it} from 'node:test'
import {
    buildClass,
    buildEr,
    buildFlowchart,
    buildGantt,
    buildLayeredArchitecture,
    buildMindmap,
    buildSequence,
    buildState,
    emptyClass,
    emptyEr,
    emptyFlowchart,
    emptyGantt,
    emptyLayeredTemplate,
    emptyMindmap,
    emptySequence,
    emptyState,
} from './builders.ts'
import {moveItem, removeAt, updateAt} from './listOps.ts'
import {parseErrorInfo} from './parseError.ts'
import {parseSourceIntoBuilder} from './parseSource.ts'
import {SNIPPETS} from './snippets.ts'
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

describe('listOps', () => {
    it('moves, updates, and removes items', () => {
        assert.deepEqual(moveItem(['a', 'b', 'c'], 0, 2), ['b', 'c', 'a'])
        assert.deepEqual(removeAt(['a', 'b', 'c'], 1), ['a', 'c'])
        assert.deepEqual(updateAt(['a', 'b'], 1, 'x'), ['a', 'x'])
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

    it('emits and round-trips the async arrow', () => {
        const draft = emptySequence()
        draft.messages[0].arrow = 'async'
        const source = buildSequence(draft)
        assert.match(source, /Client-\)API: Request \+ token/)
        const parsed = parseSourceIntoBuilder(source)
        assert.equal(parsed?.kind, 'sequence')
        if (parsed?.kind !== 'sequence') return
        assert.equal(parsed.draft.messages[0].arrow, 'async')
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

describe('buildEr', () => {
    it('emits entities and cardinality', () => {
        const source = buildEr(emptyEr())
        assert.match(source, /^erDiagram\n/)
        assert.match(source, /USER \{/)
        assert.match(source, /USER \|\|--o\{ POST : writes/)
    })
})

describe('buildState', () => {
    it('emits transitions including start/end', () => {
        const source = buildState(emptyState())
        assert.match(source, /^stateDiagram-v2\n/)
        assert.match(source, /\[\*\] --> Draft/)
        assert.match(source, /InReview --> Published: approve/)
    })
})

describe('buildClass', () => {
    it('emits classes and inheritance', () => {
        const source = buildClass(emptyClass())
        assert.match(source, /^classDiagram\n/)
        assert.match(source, /class Animal \{/)
        assert.match(source, /Animal <\|-- Dog/)
    })
})

describe('buildGantt', () => {
    it('emits titled tasks', () => {
        const source = buildGantt(emptyGantt())
        assert.match(source, /^gantt\n/)
        assert.match(source, /title Release plan/)
        assert.match(source, /Design :2026-01-01, 5d/)
    })
})

describe('buildMindmap', () => {
    it('emits indented nodes under root', () => {
        const source = buildMindmap(emptyMindmap())
        assert.match(source, /^mindmap\n/)
        assert.match(source, /root\(\(Product\)\)/)
        assert.match(source, /Users/)
    })
})

describe('parseSourceIntoBuilder', () => {
    it('round-trips flowchart drafts', () => {
        const source = buildFlowchart(emptyFlowchart())
        const parsed = parseSourceIntoBuilder(source)
        assert.equal(parsed?.kind, 'flowchart')
        if (parsed?.kind !== 'flowchart') return
        assert.ok(parsed.draft.nodes.some((node) => node.id === 'User'))
        assert.ok(parsed.draft.edges.some((edge) => edge.from === 'User'))
    })

    it('ignores flowchart directives when building nodes', () => {
        const parsed = parseSourceIntoBuilder(
            'flowchart TD\n' +
                '  direction TB\n' +
                '  classDef warning fill:#f9f\n' +
                '  A[Start] --> B[End]\n' +
                '  style A fill:#fff\n' +
                '  click A "https://example.com"\n' +
                '  linkStyle 0 stroke:red',
        )
        assert.equal(parsed?.kind, 'flowchart')
        if (parsed?.kind !== 'flowchart') return
        assert.deepEqual(
            parsed.draft.nodes.map((node) => node.id).sort(),
            ['A', 'B'],
        )
        assert.equal(parsed.draft.edges.length, 1)
    })

    it('keeps node ids that start with directive words', () => {
        const parsed = parseSourceIntoBuilder(
            'flowchart TD\n  Click[Click here] --> Next[Next]\n  Style[Style] --> Click',
        )
        assert.equal(parsed?.kind, 'flowchart')
        if (parsed?.kind !== 'flowchart') return
        assert.deepEqual(
            parsed.draft.nodes.map((node) => node.id).sort(),
            ['Click', 'Next', 'Style'],
        )
        assert.equal(parsed.draft.edges.length, 2)
    })

    it('parses the flow-subgraphs snippet without directive nodes', () => {
        const snippet = SNIPPETS.find((item) => item.id === 'flow-subgraphs')
        assert.ok(snippet)
        const parsed = parseSourceIntoBuilder(snippet.source)
        assert.equal(parsed?.kind, 'flowchart')
        if (parsed?.kind !== 'flowchart') return
        assert.deepEqual(
            parsed.draft.nodes.map((node) => node.id).sort(),
            ['API', 'CDN', 'Cache', 'DB', 'LB', 'Mobile', 'Web', 'Worker'],
        )
        assert.ok(
            parsed.draft.nodes.every(
                (node) => !['direction', 'subgraph', 'end'].includes(node.id),
            ),
        )
    })

    it('parses sequence messages', () => {
        const parsed = parseSourceIntoBuilder(buildSequence(emptySequence()))
        assert.equal(parsed?.kind, 'sequence')
        if (parsed?.kind !== 'sequence') return
        assert.equal(parsed.draft.messages.length >= 1, true)
    })

    it('parses er diagrams', () => {
        const parsed = parseSourceIntoBuilder(buildEr(emptyEr()))
        assert.equal(parsed?.kind, 'er')
    })

    it('parses class declarations without member braces', () => {
        const parsed = parseSourceIntoBuilder(
            'classDiagram\nclass Animal\nclass Dog\nAnimal <|-- Dog',
        )
        assert.equal(parsed?.kind, 'class')
        if (parsed?.kind !== 'class') return
        assert.deepEqual(
            parsed.draft.classes.map((entry) => entry.id),
            ['Animal', 'Dog'],
        )
        assert.ok(parsed.draft.classes.every((entry) => entry.members.length === 0))
        assert.equal(parsed.draft.relations.length, 1)
        assert.equal(parsed.draft.relations[0].from, 'Animal')
        assert.equal(parsed.draft.relations[0].to, 'Dog')
    })

    it('parses braced class declarations and dedupes repeated ids', () => {
        const parsed = parseSourceIntoBuilder(
            'classDiagram\nclass Animal {\n+String name\n}\nclass Dog\nclass Animal\nAnimal <|-- Dog',
        )
        assert.equal(parsed?.kind, 'class')
        if (parsed?.kind !== 'class') return
        assert.deepEqual(
            parsed.draft.classes.map((entry) => entry.id),
            ['Animal', 'Dog'],
        )
        assert.deepEqual(parsed.draft.classes[0].members, [
            {name: 'String name', kind: 'field'},
        ])
        assert.equal(parsed.draft.relations.length, 1)
    })

    it('returns null for unknown syntax', () => {
        assert.equal(parseSourceIntoBuilder('not a diagram'), null)
    })
})

describe('parseErrorInfo', () => {
    it('reads Pele-shaped line/column fields', () => {
        const info = parseErrorInfo({
            message: 'Unexpected token',
            line: 3,
            column: 4,
        })
        assert.equal(info.message, 'Unexpected token')
        assert.equal(info.line, 3)
        assert.equal(info.column, 4)
    })

    it('extracts line from message text', () => {
        const info = parseErrorInfo('Parse error on line 12: bad')
        assert.equal(info.line, 12)
    })
})
