/**
 * Best-effort parsers that hydrate builder drafts from Mermaid source.
 * Unknown / complex syntax is ignored without throwing.
 */

import {
    emptyClass,
    emptyEr,
    emptyFlowchart,
    emptyGantt,
    emptyMindmap,
    emptySequence,
    emptyState,
    type BuilderKind,
    type ClassDraft,
    type ClassRelationKind,
    type EdgeStyle,
    type ErCardinality,
    type ErDraft,
    type FlowDirection,
    type FlowchartDraft,
    type NodeShape,
    type GanttDraft,
    type MindmapDraft,
    type SequenceArrow,
    type SequenceDraft,
    type StateDraft,
} from './builders'

export type ParsedBuilder =
    | {kind: 'flowchart'; draft: FlowchartDraft}
    | {kind: 'sequence'; draft: SequenceDraft}
    | {kind: 'er'; draft: ErDraft}
    | {kind: 'state'; draft: StateDraft}
    | {kind: 'class'; draft: ClassDraft}
    | {kind: 'gantt'; draft: GanttDraft}
    | {kind: 'mindmap'; draft: MindmapDraft}
    | null

function stripComments(source: string): string {
    return source
        .split('\n')
        .map((line) => line.replace(/^\s*%%.*$/, ''))
        .join('\n')
}

function detectKind(source: string): BuilderKind | null {
    const head = stripComments(source).trimStart()
    if (/^flowchart\b/i.test(head) || /^graph\b/i.test(head)) return 'flowchart'
    if (/^sequenceDiagram\b/i.test(head)) return 'sequence'
    if (/^erDiagram\b/i.test(head)) return 'er'
    if (/^stateDiagram(?:-v2)?\b/i.test(head)) return 'state'
    if (/^classDiagram\b/i.test(head)) return 'class'
    if (/^gantt\b/i.test(head)) return 'gantt'
    if (/^mindmap\b/i.test(head)) return 'mindmap'
    return null
}

function detectShape(token: string): {id: string; label: string; shape: NodeShape} | null {
    const patterns: Array<{re: RegExp; shape: NodeShape}> = [
        {re: /^([A-Za-z][\w]*)\(\[([^\]]*)\]\)$/, shape: 'stadium'},
        {re: /^([A-Za-z][\w]*)\[\[([^\]]*)\]\]$/, shape: 'subroutine'},
        {re: /^([A-Za-z][\w]*)\[\(([^)]*)\)\]$/, shape: 'cylinder'},
        {re: /^([A-Za-z][\w]*)\{\{([^}]*)\}\}$/, shape: 'hexagon'},
        {re: /^([A-Za-z][\w]*)\{([^}]*)\}$/, shape: 'diamond'},
        {re: /^([A-Za-z][\w]*)\(\/([^/]*)\/\)$/, shape: 'parallelogram'},
        {re: /^([A-Za-z][\w]*)\(([^)]*)\)$/, shape: 'rounded'},
        {re: /^([A-Za-z][\w]*)\[([^\]]*)\]$/, shape: 'rect'},
        {re: /^([A-Za-z][\w]*)$/, shape: 'rect'},
    ]
    for (const {re, shape} of patterns) {
        const match = token.match(re)
        if (!match) continue
        const id = match[1]
        const label = (match[2] ?? id).replace(/^"|"$/g, '')
        return {id, label, shape}
    }
    return null
}

function parseFlowchart(source: string): FlowchartDraft {
    const draft = emptyFlowchart()
    draft.nodes = []
    draft.edges = []
    const lines = stripComments(source).split('\n')
    const first = lines.find((line) => /^\s*(flowchart|graph)\b/i.test(line))
    if (first) {
        const dirMatch = first.match(/\b(TD|TB|LR|BT|RL)\b/i)
        if (dirMatch) {
            const dir = dirMatch[1].toUpperCase()
            draft.direction = (dir === 'TB' ? 'TD' : dir) as FlowDirection
        }
    }

    const nodeById = new Map<string, {id: string; label: string; shape: NodeShape}>()

    const ensureNode = (raw: string) => {
        const cleaned = raw.trim()
        const parsed = detectShape(cleaned)
        if (!parsed) return cleaned.match(/^([A-Za-z][\w]*)/)?.[1] ?? ''
        if (!nodeById.has(parsed.id)) nodeById.set(parsed.id, parsed)
        return parsed.id
    }

    for (const line of lines) {
        const trimmed = line.trim()
        if (!trimmed || /^(flowchart|graph)\b/i.test(trimmed)) continue
        if (/^subgraph\b|^end\b/i.test(trimmed)) continue
        if (
            /^(direction|classDef|class|style|linkStyle|click|accTitle|accDescr)\b/i.test(
                trimmed,
            )
        ) {
            continue
        }

        const edgeMatch = trimmed.match(
            /^(.+?)\s*((?:-->|-.->|==>)(?:\|[^|]*\|)?)\s*(.+)$/,
        )
        if (edgeMatch) {
            const from = ensureNode(edgeMatch[1])
            const to = ensureNode(edgeMatch[3])
            const arrow = edgeMatch[2]
            let style: EdgeStyle = 'solid'
            if (arrow.startsWith('-.')) style = 'dotted'
            else if (arrow.startsWith('==')) style = 'thick'
            const label = arrow.match(/\|([^|]*)\|/)?.[1] ?? ''
            if (from && to) draft.edges.push({from, to, label, style})
            continue
        }

        if (detectShape(trimmed) || /^[A-Za-z][\w]*$/.test(trimmed)) {
            ensureNode(trimmed)
        }
    }

    draft.nodes = [...nodeById.values()]
    if (draft.nodes.length === 0) return emptyFlowchart()
    return draft
}

function parseSequence(source: string): SequenceDraft {
    const draft = emptySequence()
    draft.participants = []
    draft.messages = []
    const seen = new Set<string>()

    for (const line of stripComments(source).split('\n')) {
        const trimmed = line.trim()
        const participant = trimmed.match(
            /^(?:participant|actor)\s+([A-Za-z][\w]*)(?:\s+as\s+(.+))?$/i,
        )
        if (participant) {
            const id = participant[1]
            if (!seen.has(id)) {
                seen.add(id)
                draft.participants.push({
                    id,
                    label: (participant[2] ?? id).trim(),
                })
            }
            continue
        }

        const message = trimmed.match(
            /^([A-Za-z][\w]*)\s*(-->>|->>|--x|-x|--\)|-\))\s*([A-Za-z][\w]*)\s*:\s*(.+)$/,
        )
        if (message) {
            const from = message[1]
            const to = message[3]
            const arrowToken = message[2]
            const arrow: SequenceArrow =
                arrowToken === '-)' || arrowToken === '--)'
                    ? 'async'
                    : arrowToken.startsWith('--')
                      ? 'reply'
                      : 'sync'
            for (const id of [from, to]) {
                if (!seen.has(id)) {
                    seen.add(id)
                    draft.participants.push({id, label: id})
                }
            }
            draft.messages.push({
                from,
                to,
                text: message[4].trim(),
                arrow,
            })
        }
    }

    if (draft.participants.length === 0) return emptySequence()
    return draft
}

function parseEr(source: string): ErDraft {
    const draft = emptyEr()
    draft.entities = []
    draft.relations = []
    const lines = stripComments(source).split('\n')
    let current: {id: string; attributes: Array<{name: string; type: string}>} | null =
        null

    const flush = () => {
        if (current) {
            draft.entities.push(current)
            current = null
        }
    }

    for (const line of lines) {
        const trimmed = line.trim()
        if (!trimmed || /^erDiagram\b/i.test(trimmed)) continue

        const entityOpen = trimmed.match(/^([A-Za-z][\w]*)\s*\{$/)
        if (entityOpen) {
            flush()
            current = {id: entityOpen[1], attributes: []}
            continue
        }
        if (trimmed === '}') {
            flush()
            continue
        }
        if (current) {
            const attr = trimmed.match(/^(\S+)\s+(\S+)$/)
            if (attr) {
                current.attributes.push({type: attr[1], name: attr[2]})
            }
            continue
        }

        const relation = trimmed.match(
            /^([A-Za-z][\w]*)\s+(\|\|--\|\||\|\|--o\{|\}o--\|\||\}o--o\{|\|\|--o\||\}\|--\|\|)\s+([A-Za-z][\w]*)\s*:\s*(.+)$/,
        )
        if (relation) {
            draft.relations.push({
                from: relation[1],
                to: relation[3],
                cardinality: relation[2] as ErCardinality,
                label: relation[4].trim(),
            })
        }
    }
    flush()
    if (draft.entities.length === 0) return emptyEr()
    return draft
}

function parseState(source: string): StateDraft {
    const draft = emptyState()
    draft.states = []
    draft.transitions = []
    const states = new Set<string>()

    for (const line of stripComments(source).split('\n')) {
        const trimmed = line.trim()
        if (!trimmed || /^stateDiagram/.test(trimmed)) continue
        const transition = trimmed.match(
            /^(\[\*\]|[A-Za-z][\w]*)\s*-->\s*(\[\*\]|[A-Za-z][\w]*)(?:\s*:\s*(.*))?$/,
        )
        if (transition) {
            const from = transition[1]
            const to = transition[2]
            if (from !== '[*]') states.add(from)
            if (to !== '[*]') states.add(to)
            draft.transitions.push({
                from,
                to,
                label: (transition[3] ?? '').trim(),
            })
            continue
        }
        const stateOnly = trimmed.match(/^([A-Za-z][\w]*)$/)
        if (stateOnly) states.add(stateOnly[1])
    }

    draft.states = [...states]
    if (draft.transitions.length === 0) return emptyState()
    return draft
}

function parseClass(source: string): ClassDraft {
    const draft = emptyClass()
    draft.classes = []
    draft.relations = []
    const lines = stripComments(source).split('\n')
    let current: {
        id: string
        members: Array<{name: string; kind: 'field' | 'method'}>
    } | null = null

    const flush = () => {
        if (current) {
            draft.classes.push(current)
            current = null
        }
    }

    for (const line of lines) {
        const trimmed = line.trim()
        if (!trimmed || /^classDiagram\b/i.test(trimmed)) continue
        const open = trimmed.match(/^class\s+([A-Za-z][\w]*)\s*(\{)?$/)
        if (open) {
            flush()
            if (open[2]) {
                draft.classes = draft.classes.filter((entry) => entry.id !== open[1])
                current = {id: open[1], members: []}
            } else if (!draft.classes.some((entry) => entry.id === open[1])) {
                draft.classes.push({id: open[1], members: []})
            }
            continue
        }
        if (trimmed === '{') continue
        if (trimmed === '}') {
            flush()
            continue
        }
        if (current) {
            const method = trimmed.match(/^[+\-#~]?(.+)\(\)$/)
            const field = trimmed.match(/^[+\-#~]?(.+)$/)
            if (method) {
                current.members.push({name: method[1].trim(), kind: 'method'})
            } else if (field) {
                current.members.push({name: field[1].trim(), kind: 'field'})
            }
            continue
        }

        const relation = trimmed.match(
            /^([A-Za-z][\w]*)\s*(<\|--|\*--|o--|-->|\.\.>|\.\.\|>)\s*([A-Za-z][\w]*)(?:\s*:\s*(.*))?$/,
        )
        if (relation) {
            draft.relations.push({
                from: relation[1],
                to: relation[3],
                kind: relation[2] as ClassRelationKind,
                label: (relation[4] ?? '').trim(),
            })
        }
    }
    flush()
    if (draft.classes.length === 0) return emptyClass()
    return draft
}

function parseGantt(source: string): GanttDraft {
    const draft = emptyGantt()
    draft.tasks = []
    for (const line of stripComments(source).split('\n')) {
        const trimmed = line.trim()
        const title = trimmed.match(/^title\s+(.+)$/i)
        if (title) {
            draft.title = title[1].trim()
            continue
        }
        const section = trimmed.match(/^section\s+(.+)$/i)
        if (section) {
            draft.section = section[1].trim()
            continue
        }
        const task = trimmed.match(/^(.+?)\s*:\s*([^,]+),\s*(.+)$/)
        if (task && !/^(gantt|dateFormat|title|section)\b/i.test(trimmed)) {
            draft.tasks.push({
                name: task[1].trim(),
                start: task[2].trim(),
                duration: task[3].trim(),
            })
        }
    }
    if (draft.tasks.length === 0) return emptyGantt()
    return draft
}

function parseMindmap(source: string): MindmapDraft {
    const draft = emptyMindmap()
    draft.nodes = []
    draft.root = 'Idea'
    for (const line of stripComments(source).split('\n')) {
        if (/^\s*mindmap\s*$/i.test(line)) continue
        const root = line.match(/^\s*root\(\((.+)\)\)\s*$/)
        if (root) {
            draft.root = root[1].trim()
            continue
        }
        const indent = line.match(/^( *)(\S.*)$/)
        if (!indent) continue
        const spaces = indent[1].length
        // root line uses 2 spaces; children deepen by 2
        const level = Math.max(1, Math.round(spaces / 2) - 1)
        draft.nodes.push({text: indent[2].trim(), level})
    }
    if (draft.nodes.length === 0) return emptyMindmap()
    return draft
}

/** Parse Mermaid source into a builder draft when the type is recognized. */
export function parseSourceIntoBuilder(source: string): ParsedBuilder {
    const kind = detectKind(source)
    if (!kind) return null
    try {
        switch (kind) {
            case 'flowchart':
                return {kind, draft: parseFlowchart(source)}
            case 'sequence':
                return {kind, draft: parseSequence(source)}
            case 'er':
                return {kind, draft: parseEr(source)}
            case 'state':
                return {kind, draft: parseState(source)}
            case 'class':
                return {kind, draft: parseClass(source)}
            case 'gantt':
                return {kind, draft: parseGantt(source)}
            case 'mindmap':
                return {kind, draft: parseMindmap(source)}
            default:
                return null
        }
    } catch {
        return null
    }
}


