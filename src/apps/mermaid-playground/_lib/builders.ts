import {formatLabel, formatMessage, toMermaidId} from './sanitize'

// ------------------------------------------------------------------
// Flowchart builder
// ------------------------------------------------------------------

export type FlowDirection = 'TD' | 'LR' | 'BT' | 'RL'

export type NodeShape =
    | 'rect'
    | 'rounded'
    | 'stadium'
    | 'diamond'
    | 'cylinder'
    | 'subroutine'
    | 'hexagon'
    | 'parallelogram'

export type EdgeStyle = 'solid' | 'dotted' | 'thick'

export type FlowNode = {
    id: string
    label: string
    shape: NodeShape
}

export type FlowEdge = {
    from: string
    to: string
    label: string
    style: EdgeStyle
}

export type FlowchartDraft = {
    direction: FlowDirection
    nodes: FlowNode[]
    edges: FlowEdge[]
}

const SHAPE_WRAP: Record<NodeShape, (id: string, label: string) => string> = {
    rect: (id, label) => `${id}[${label}]`,
    rounded: (id, label) => `${id}(${label})`,
    stadium: (id, label) => `${id}([${label}])`,
    diamond: (id, label) => `${id}{${label}}`,
    cylinder: (id, label) => `${id}[(${label})]`,
    subroutine: (id, label) => `${id}[[${label}]]`,
    hexagon: (id, label) => `${id}{{${label}}}`,
    parallelogram: (id, label) => `${id}[/${label}/]`,
}

function edgeArrow(style: EdgeStyle, label: string): string {
    const text = label.trim().replace(/\|/g, '/')
    const tagged = text ? `|${text}|` : ''
    switch (style) {
        case 'dotted':
            return `-.->${tagged}`
        case 'thick':
            return `==>${tagged}`
        default:
            return `-->${tagged}`
    }
}

export function buildFlowchart(draft: FlowchartDraft): string {
    const seen = new Set<string>()
    const lines: string[] = [`flowchart ${draft.direction}`]

    for (const [index, node] of draft.nodes.entries()) {
        const id = toMermaidId(node.id || node.label, `N${index + 1}`)
        if (seen.has(id)) continue
        seen.add(id)
        lines.push(`    ${SHAPE_WRAP[node.shape](id, formatLabel(node.label || id))}`)
    }

    for (const edge of draft.edges) {
        const from = toMermaidId(edge.from, '')
        const to = toMermaidId(edge.to, '')
        if (!from || !to) continue
        lines.push(`    ${from} ${edgeArrow(edge.style, edge.label)} ${to}`)
    }

    return `${lines.join('\n')}\n`
}

export function emptyFlowchart(): FlowchartDraft {
    return {
        direction: 'LR',
        nodes: [
            {id: 'User', label: 'User', shape: 'stadium'},
            {id: 'API', label: 'API', shape: 'subroutine'},
            {id: 'DB', label: 'Database', shape: 'cylinder'},
        ],
        edges: [
            {from: 'User', to: 'API', label: 'HTTPS', style: 'solid'},
            {from: 'API', to: 'DB', label: 'SQL', style: 'solid'},
        ],
    }
}

// ------------------------------------------------------------------
// Sequence builder
// ------------------------------------------------------------------

export type SequenceArrow = 'sync' | 'async' | 'reply'

export type SequenceParticipant = {
    id: string
    label: string
}

export type SequenceMessage = {
    from: string
    to: string
    text: string
    arrow: SequenceArrow
}

export type SequenceDraft = {
    participants: SequenceParticipant[]
    messages: SequenceMessage[]
}

function sequenceArrow(kind: SequenceArrow): string {
    switch (kind) {
        case 'async':
            return '-->>'
        case 'reply':
            return '-->>'
        default:
            return '->>'
    }
}

export function buildSequence(draft: SequenceDraft): string {
    const lines: string[] = ['sequenceDiagram']
    const seen = new Set<string>()

    for (const [index, participant] of draft.participants.entries()) {
        const id = toMermaidId(participant.id || participant.label, `P${index + 1}`)
        if (seen.has(id)) continue
        seen.add(id)
        const label = participant.label.trim() || id
        lines.push(`    participant ${id} as ${label.replace(/\n/g, ' ').slice(0, 48)}`)
    }

    for (const message of draft.messages) {
        const from = toMermaidId(message.from, '')
        const to = toMermaidId(message.to, '')
        if (!from || !to) continue
        lines.push(
            `    ${from}${sequenceArrow(message.arrow)}${to}: ${formatMessage(message.text)}`,
        )
    }

    return `${lines.join('\n')}\n`
}

export function emptySequence(): SequenceDraft {
    return {
        participants: [
            {id: 'Client', label: 'Client'},
            {id: 'API', label: 'API'},
            {id: 'Auth', label: 'Auth'},
        ],
        messages: [
            {from: 'Client', to: 'API', text: 'Request + token', arrow: 'sync'},
            {from: 'API', to: 'Auth', text: 'Validate', arrow: 'sync'},
            {from: 'Auth', to: 'API', text: 'Claims', arrow: 'reply'},
            {from: 'API', to: 'Client', text: 'Response', arrow: 'reply'},
        ],
    }
}

// ------------------------------------------------------------------
// Layered architecture template (fill-in fields)
// ------------------------------------------------------------------

export type LayeredTemplate = {
    client: string
    edge: string
    app: string
    data: string
}

export function buildLayeredArchitecture(fields: LayeredTemplate): string {
    const client = formatLabel(fields.client.trim() || 'Web user')
    const edge = formatLabel(fields.edge.trim() || 'API gateway')
    const app = formatLabel(fields.app.trim() || 'Application')
    const data = formatLabel(fields.data.trim() || 'Database')

    return `flowchart TB
    subgraph clients [Clients]
        Web([${client}])
    end
    subgraph edge [Edge]
        GW[[${edge}]]
    end
    subgraph platform [Platform]
        App[${app}]
        DB[(${data})]
    end
    Web --> GW
    GW --> App
    App --> DB
`
}

export function emptyLayeredTemplate(): LayeredTemplate {
    return {
        client: 'Web user',
        edge: 'API gateway',
        app: 'Application',
        data: 'Postgres',
    }
}

// ------------------------------------------------------------------
// ER builder
// ------------------------------------------------------------------

export type ErCardinality =
    | '||--||'
    | '||--o{'
    | '}o--||'
    | '}o--o{'
    | '||--o|'
    | '}|--||'

export type ErAttribute = {
    name: string
    type: string
}

export type ErEntity = {
    id: string
    attributes: ErAttribute[]
}

export type ErRelation = {
    from: string
    to: string
    label: string
    cardinality: ErCardinality
}

export type ErDraft = {
    entities: ErEntity[]
    relations: ErRelation[]
}

export function buildEr(draft: ErDraft): string {
    const lines: string[] = ['erDiagram']
    const seen = new Set<string>()

    for (const [index, entity] of draft.entities.entries()) {
        const id = toMermaidId(entity.id, `E${index + 1}`).toUpperCase()
        if (seen.has(id)) continue
        seen.add(id)
        lines.push(`    ${id} {`)
        for (const attr of entity.attributes) {
            const type = (attr.type.trim() || 'string').replace(/\s+/g, '_')
            const name = (attr.name.trim() || 'field').replace(/\s+/g, '_')
            lines.push(`        ${type} ${name}`)
        }
        lines.push('    }')
    }

    for (const relation of draft.relations) {
        const from = toMermaidId(relation.from, '').toUpperCase()
        const to = toMermaidId(relation.to, '').toUpperCase()
        if (!from || !to) continue
        const label = (relation.label.trim() || 'rel').replace(/"/g, "'")
        lines.push(`    ${from} ${relation.cardinality} ${to} : ${label}`)
    }

    return `${lines.join('\n')}\n`
}

export function emptyEr(): ErDraft {
    return {
        entities: [
            {
                id: 'USER',
                attributes: [
                    {name: 'id', type: 'string'},
                    {name: 'name', type: 'string'},
                ],
            },
            {
                id: 'POST',
                attributes: [
                    {name: 'id', type: 'string'},
                    {name: 'title', type: 'string'},
                ],
            },
        ],
        relations: [
            {from: 'USER', to: 'POST', label: 'writes', cardinality: '||--o{'},
        ],
    }
}

// ------------------------------------------------------------------
// State builder
// ------------------------------------------------------------------

export type StateTransition = {
    from: string
    to: string
    label: string
}

export type StateDraft = {
    states: string[]
    transitions: StateTransition[]
}

export function buildState(draft: StateDraft): string {
    const lines: string[] = ['stateDiagram-v2']
    const seen = new Set<string>()

    for (const [index, state] of draft.states.entries()) {
        const id = toMermaidId(state, `S${index + 1}`)
        if (!id || seen.has(id)) continue
        seen.add(id)
        lines.push(`    ${id}`)
    }

    for (const [index, transition] of draft.transitions.entries()) {
        const from =
            transition.from.trim() === '[*]'
                ? '[*]'
                : toMermaidId(transition.from, '')
        const to =
            transition.to.trim() === '[*]'
                ? '[*]'
                : toMermaidId(transition.to, '')
        if (!from || !to) continue
        const label = transition.label.trim()
        if (index === 0 && from !== '[*]' && !draft.transitions.some((t) => t.from === '[*]')) {
            // Keep user order; no auto [*] injection.
        }
        lines.push(label ? `    ${from} --> ${to}: ${label}` : `    ${from} --> ${to}`)
    }

    return `${lines.join('\n')}\n`
}

export function emptyState(): StateDraft {
    return {
        states: ['Draft', 'InReview', 'Published'],
        transitions: [
            {from: '[*]', to: 'Draft', label: ''},
            {from: 'Draft', to: 'InReview', label: 'submit'},
            {from: 'InReview', to: 'Draft', label: 'request changes'},
            {from: 'InReview', to: 'Published', label: 'approve'},
            {from: 'Published', to: '[*]', label: ''},
        ],
    }
}

// ------------------------------------------------------------------
// Class builder
// ------------------------------------------------------------------

export type ClassMember = {
    name: string
    kind: 'field' | 'method'
}

export type ClassNode = {
    id: string
    members: ClassMember[]
}

export type ClassRelationKind = '<|--' | '*--' | 'o--' | '-->' | '..>' | '..|>'

export type ClassRelation = {
    from: string
    to: string
    kind: ClassRelationKind
    label: string
}

export type ClassDraft = {
    classes: ClassNode[]
    relations: ClassRelation[]
}

export function buildClass(draft: ClassDraft): string {
    const lines: string[] = ['classDiagram']
    const seen = new Set<string>()

    for (const [index, node] of draft.classes.entries()) {
        const id = toMermaidId(node.id, `C${index + 1}`)
        if (seen.has(id)) continue
        seen.add(id)
        lines.push(`    class ${id} {`)
        for (const member of node.members) {
            const name = member.name.trim() || 'member'
            lines.push(
                member.kind === 'method'
                    ? `        +${name}()`
                    : `        +${name}`,
            )
        }
        lines.push('    }')
    }

    for (const relation of draft.relations) {
        const from = toMermaidId(relation.from, '')
        const to = toMermaidId(relation.to, '')
        if (!from || !to) continue
        const label = relation.label.trim()
        lines.push(
            label
                ? `    ${from} ${relation.kind} ${to} : ${label}`
                : `    ${from} ${relation.kind} ${to}`,
        )
    }

    return `${lines.join('\n')}\n`
}

export function emptyClass(): ClassDraft {
    return {
        classes: [
            {
                id: 'Animal',
                members: [
                    {name: 'name', kind: 'field'},
                    {name: 'speak', kind: 'method'},
                ],
            },
            {
                id: 'Dog',
                members: [{name: 'bark', kind: 'method'}],
            },
        ],
        relations: [{from: 'Animal', to: 'Dog', kind: '<|--', label: ''}],
    }
}

// ------------------------------------------------------------------
// Gantt builder
// ------------------------------------------------------------------

export type GanttTask = {
    name: string
    start: string
    duration: string
}

export type GanttDraft = {
    title: string
    section: string
    tasks: GanttTask[]
}

export function buildGantt(draft: GanttDraft): string {
    const title = draft.title.trim() || 'Schedule'
    const section = draft.section.trim() || 'Work'
    const lines: string[] = [
        'gantt',
        `    title ${title}`,
        '    dateFormat YYYY-MM-DD',
        `    section ${section}`,
    ]

    for (const [index, task] of draft.tasks.entries()) {
        const name = (task.name.trim() || `Task ${index + 1}`).replace(/:/g, '-')
        const start = task.start.trim() || '2026-01-01'
        const duration = task.duration.trim() || '3d'
        lines.push(`    ${name} :${start}, ${duration}`)
    }

    return `${lines.join('\n')}\n`
}

export function emptyGantt(): GanttDraft {
    return {
        title: 'Release plan',
        section: 'Delivery',
        tasks: [
            {name: 'Design', start: '2026-01-01', duration: '5d'},
            {name: 'Build', start: '2026-01-06', duration: '10d'},
            {name: 'Ship', start: '2026-01-16', duration: '2d'},
        ],
    }
}

// ------------------------------------------------------------------
// Mindmap builder (flat levels under one root)
// ------------------------------------------------------------------

export type MindmapNode = {
    text: string
    level: number
}

export type MindmapDraft = {
    root: string
    nodes: MindmapNode[]
}

export function buildMindmap(draft: MindmapDraft): string {
    const root = draft.root.trim() || 'Idea'
    const lines: string[] = ['mindmap', `  root((${root}))`]
    for (const node of draft.nodes) {
        const text = node.text.trim()
        if (!text) continue
        const level = Math.min(4, Math.max(1, Math.floor(node.level) || 1))
        const indent = '  '.repeat(level + 1)
        lines.push(`${indent}${text}`)
    }
    return `${lines.join('\n')}\n`
}

export function emptyMindmap(): MindmapDraft {
    return {
        root: 'Product',
        nodes: [
            {text: 'Users', level: 1},
            {text: 'Builders', level: 2},
            {text: 'Readers', level: 2},
            {text: 'Channels', level: 1},
            {text: 'Docs', level: 2},
            {text: 'Playground', level: 2},
        ],
    }
}

export type BuilderKind =
    | 'flowchart'
    | 'sequence'
    | 'layered'
    | 'er'
    | 'state'
    | 'class'
    | 'gantt'
    | 'mindmap'

export const BUILDER_KINDS: Array<{id: BuilderKind; label: string}> = [
    {id: 'flowchart', label: 'Flowchart'},
    {id: 'sequence', label: 'Sequence'},
    {id: 'layered', label: 'Layered architecture'},
    {id: 'er', label: 'ER diagram'},
    {id: 'state', label: 'State diagram'},
    {id: 'class', label: 'Class diagram'},
    {id: 'gantt', label: 'Gantt'},
    {id: 'mindmap', label: 'Mindmap'},
]
