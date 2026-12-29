/**
 * Best-effort parsers that hydrate builder drafts from Mermaid source.
 * Unknown / complex syntax is ignored without throwing.
 */

import {
    CLASS_RELATION_KINDS,
    EDGE_ARROWS,
    ER_CARDINALITIES,
    SEQUENCE_ARROWS,
    SHAPE_WRAP,
    emptyClass,
    emptyEr,
    emptyFlowchart,
    emptyGantt,
    emptyMindmap,
    emptySequence,
    emptyState,
    type BuilderDrafts,
    type ClassDraft,
    type ClassNode,
    type ClassRelationKind,
    type EdgeStyle,
    type ErCardinality,
    type ErDraft,
    type ErEntity,
    type FlowDirection,
    type FlowNode,
    type FlowchartDraft,
    type GanttDraft,
    type MindmapDraft,
    type NodeShape,
    type SequenceArrow,
    type SequenceDraft,
    type StateDraft,
} from './builders'

type ParsableKind = Exclude<keyof BuilderDrafts, 'layered'>

export type ParsedBuilder =
    | {[K in ParsableKind]: {kind: K; draft: BuilderDrafts[K]}}[ParsableKind]
    | null

const ID = '([A-Za-z]\\w*)'

function escapeRegExp(token: string): string {
    return token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function oneOf(tokens: readonly string[]): string {
    return `(${tokens.map(escapeRegExp).join('|')})`
}

function sourceLines(source: string): string[] {
    return source.split('\n').map((line) => line.replace(/^\s*%%.*$/, ''))
}

// Longer delimiters first so they win over their single-character prefixes.
const SHAPE_ORDER: NodeShape[] = [
    'stadium',
    'subroutine',
    'cylinder',
    'hexagon',
    'diamond',
    'parallelogram',
    'rounded',
    'rect',
]

const SHAPE_PATTERNS: Array<[RegExp, NodeShape]> = [
    ...SHAPE_ORDER.map((shape): [RegExp, NodeShape] => {
        const [open, close] =
            shape === 'parallelogram' ? ['(/', '/)'] : SHAPE_WRAP[shape]
        const label = `([^${escapeRegExp(close[0])}]*)`
        return [new RegExp(`^${ID}${escapeRegExp(open)}${label}${escapeRegExp(close)}$`), shape]
    }),
    [new RegExp(`^${ID}$`), 'rect'],
]

const EDGE_STYLES = Object.keys(EDGE_ARROWS) as EdgeStyle[]
const EDGE_PATTERN = new RegExp(
    `^(.+?)\\s*${oneOf(Object.values(EDGE_ARROWS))}(?:\\|([^|]*)\\|)?\\s*(.+)$`,
)

const SEQUENCE_MESSAGE = new RegExp(
    `^${ID}\\s*${oneOf([...Object.values(SEQUENCE_ARROWS), '--x', '-x', '--)'])}\\s*${ID}\\s*:\\s*(.+)$`,
)

const ER_RELATION = new RegExp(
    `^${ID}\\s+${oneOf(ER_CARDINALITIES)}\\s+${ID}\\s*:\\s*(.+)$`,
)

const CLASS_RELATION = new RegExp(
    `^${ID}\\s*${oneOf(CLASS_RELATION_KINDS)}\\s*${ID}(?:\\s*:\\s*(.*))?$`,
)

function detectShape(token: string): FlowNode | null {
    for (const [re, shape] of SHAPE_PATTERNS) {
        const match = token.match(re)
        if (!match) continue
        const id = match[1]
        return {id, label: (match[2] ?? id).replace(/^"|"$/g, ''), shape}
    }
    return null
}

function parseFlowchart(lines: string[]): FlowchartDraft {
    const draft: FlowchartDraft = {direction: 'LR', nodes: [], edges: []}
    const first = lines.find((line) => /^\s*(flowchart|graph)\b/i.test(line))
    const dir = first?.match(/\b(TD|TB|LR|BT|RL)\b/i)?.[1].toUpperCase()
    if (dir) draft.direction = (dir === 'TB' ? 'TD' : dir) as FlowDirection

    const nodeById = new Map<string, FlowNode>()
    const ensureNode = (raw: string) => {
        const cleaned = raw.trim()
        const parsed = detectShape(cleaned)
        if (!parsed) return cleaned.match(/^([A-Za-z][\w]*)/)?.[1] ?? ''
        if (!nodeById.has(parsed.id)) nodeById.set(parsed.id, parsed)
        return parsed.id
    }

    for (const line of lines) {
        const trimmed = line.trim()
        if (!trimmed || /^(flowchart|graph|subgraph|end)\b/i.test(trimmed)) continue
        if (
            /^(direction|classDef|class|style|linkStyle|click|accTitle|accDescr)\b/.test(
                trimmed,
            )
        ) {
            continue
        }

        const edgeMatch = trimmed.match(EDGE_PATTERN)
        if (edgeMatch) {
            const from = ensureNode(edgeMatch[1])
            const to = ensureNode(edgeMatch[4])
            const style =
                EDGE_STYLES.find((key) => EDGE_ARROWS[key] === edgeMatch[2]) ?? 'solid'
            const label = edgeMatch[3] ?? ''
            if (from && to) draft.edges.push({from, to, label, style})
            continue
        }

        if (detectShape(trimmed)) ensureNode(trimmed)
    }

    draft.nodes = [...nodeById.values()]
    return draft.nodes.length === 0 ? emptyFlowchart() : draft
}

function parseSequence(lines: string[]): SequenceDraft {
    const draft: SequenceDraft = {participants: [], messages: []}
    const seen = new Set<string>()
    const addParticipant = (id: string, label: string) => {
        if (seen.has(id)) return
        seen.add(id)
        draft.participants.push({id, label})
    }

    for (const line of lines) {
        const trimmed = line.trim()
        const participant = trimmed.match(
            /^(?:participant|actor)\s+([A-Za-z][\w]*)(?:\s+as\s+(.+))?$/i,
        )
        if (participant) {
            addParticipant(participant[1], (participant[2] ?? participant[1]).trim())
            continue
        }

        const message = trimmed.match(SEQUENCE_MESSAGE)
        if (!message) continue
        const [, from, token, to, text] = message
        const arrow: SequenceArrow = token.endsWith(SEQUENCE_ARROWS.async)
            ? 'async'
            : token.startsWith('--')
              ? 'reply'
              : 'sync'
        addParticipant(from, from)
        addParticipant(to, to)
        draft.messages.push({from, to, text: text.trim(), arrow})
    }

    return draft.participants.length === 0 ? emptySequence() : draft
}

function parseEr(lines: string[]): ErDraft {
    const draft: ErDraft = {entities: [], relations: []}
    let current: ErEntity | null = null

    for (const line of lines) {
        const trimmed = line.trim()
        if (!trimmed || /^erDiagram\b/i.test(trimmed)) continue

        const entityOpen = trimmed.match(/^([A-Za-z][\w]*)\s*\{$/)
        if (entityOpen) {
            current = {id: entityOpen[1], attributes: []}
            draft.entities.push(current)
            continue
        }
        if (trimmed === '}') {
            current = null
            continue
        }
        if (current) {
            const attr = trimmed.match(/^(\S+)\s+(\S+)$/)
            if (attr) current.attributes.push({type: attr[1], name: attr[2]})
            continue
        }

        const relation = trimmed.match(ER_RELATION)
        if (relation) {
            draft.relations.push({
                from: relation[1],
                to: relation[3],
                cardinality: relation[2] as ErCardinality,
                label: relation[4].trim(),
            })
        }
    }
    return draft.entities.length === 0 ? emptyEr() : draft
}

function parseState(lines: string[]): StateDraft {
    const transitions: StateDraft['transitions'] = []
    const states = new Set<string>()

    for (const line of lines) {
        const trimmed = line.trim()
        if (!trimmed || /^stateDiagram/.test(trimmed)) continue
        const transition = trimmed.match(
            /^(\[\*\]|[A-Za-z][\w]*)\s*-->\s*(\[\*\]|[A-Za-z][\w]*)(?:\s*:\s*(.*))?$/,
        )
        if (transition) {
            const [, from, to, label = ''] = transition
            if (from !== '[*]') states.add(from)
            if (to !== '[*]') states.add(to)
            transitions.push({from, to, label: label.trim()})
            continue
        }
        const stateOnly = trimmed.match(/^([A-Za-z][\w]*)$/)
        if (stateOnly) states.add(stateOnly[1])
    }

    return transitions.length === 0
        ? emptyState()
        : {states: [...states], transitions}
}

function parseClass(lines: string[]): ClassDraft {
    const draft: ClassDraft = {classes: [], relations: []}
    let current: ClassNode | null = null

    for (const line of lines) {
        const trimmed = line.trim()
        if (!trimmed || /^classDiagram\b/i.test(trimmed)) continue
        const open = trimmed.match(/^class\s+([A-Za-z][\w]*)\s*(\{)?$/)
        if (open) {
            current = null
            if (open[2]) {
                current = {id: open[1], members: []}
                draft.classes = [
                    ...draft.classes.filter((entry) => entry.id !== open[1]),
                    current,
                ]
            } else if (!draft.classes.some((entry) => entry.id === open[1])) {
                draft.classes.push({id: open[1], members: []})
            }
            continue
        }
        if (trimmed === '{') continue
        if (trimmed === '}') {
            current = null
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

        const relation = trimmed.match(CLASS_RELATION)
        if (relation) {
            draft.relations.push({
                from: relation[1],
                to: relation[3],
                kind: relation[2] as ClassRelationKind,
                label: (relation[4] ?? '').trim(),
            })
        }
    }
    return draft.classes.length === 0 ? emptyClass() : draft
}

function parseGantt(lines: string[]): GanttDraft {
    const draft: GanttDraft = {...emptyGantt(), tasks: []}
    for (const line of lines) {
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
    return draft.tasks.length === 0 ? emptyGantt() : draft
}

function parseMindmap(lines: string[]): MindmapDraft {
    const draft: MindmapDraft = {root: 'Idea', nodes: []}
    for (const line of lines) {
        if (/^\s*mindmap\s*$/i.test(line)) continue
        const root = line.match(/^\s*root\(\((.+)\)\)\s*$/)
        if (root) {
            draft.root = root[1].trim()
            continue
        }
        const indent = line.match(/^( *)(\S.*)$/)
        if (!indent) continue
        // root line uses 2 spaces; children deepen by 2
        const level = Math.max(1, Math.round(indent[1].length / 2) - 1)
        draft.nodes.push({text: indent[2].trim(), level})
    }
    return draft.nodes.length === 0 ? emptyMindmap() : draft
}

const PARSERS: {
    [K in ParsableKind]: [RegExp, (lines: string[]) => BuilderDrafts[K]]
} = {
    flowchart: [/^(?:flowchart|graph)\b/i, parseFlowchart],
    sequence: [/^sequenceDiagram\b/i, parseSequence],
    er: [/^erDiagram\b/i, parseEr],
    state: [/^stateDiagram(?:-v2)?\b/i, parseState],
    class: [/^classDiagram\b/i, parseClass],
    gantt: [/^gantt\b/i, parseGantt],
    mindmap: [/^mindmap\b/i, parseMindmap],
}

/** Parse Mermaid source into a builder draft when the type is recognized. */
export function parseSourceIntoBuilder(source: string): ParsedBuilder {
    const lines = sourceLines(source)
    const head = lines.join('\n').trimStart()
    const kind = (Object.keys(PARSERS) as ParsableKind[]).find((key) =>
        PARSERS[key][0].test(head),
    )
    if (!kind) return null
    try {
        return {kind, draft: PARSERS[kind][1](lines)} as ParsedBuilder
    } catch {
        return null
    }
}
