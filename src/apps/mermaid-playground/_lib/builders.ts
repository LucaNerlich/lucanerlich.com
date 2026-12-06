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

export type BuilderKind = 'flowchart' | 'sequence' | 'layered'
