import {useState} from 'react'
import type {ReactNode} from 'react'
import {
    buildFlowchart,
    buildLayeredArchitecture,
    buildSequence,
    emptyFlowchart,
    emptyLayeredTemplate,
    emptySequence,
    type BuilderKind,
    type EdgeStyle,
    type FlowDirection,
    type FlowchartDraft,
    type LayeredTemplate,
    type NodeShape,
    type SequenceArrow,
    type SequenceDraft,
} from '../_lib/builders'
import styles from '../mermaid-playground.module.css'

type BuilderPanelProps = {
    onApply: (source: string) => void
}

const SHAPE_OPTIONS: Array<{value: NodeShape; label: string}> = [
    {value: 'rect', label: 'Rectangle'},
    {value: 'rounded', label: 'Rounded'},
    {value: 'stadium', label: 'Stadium (actor)'},
    {value: 'subroutine', label: 'API / gateway'},
    {value: 'cylinder', label: 'Database'},
    {value: 'hexagon', label: 'Queue'},
    {value: 'diamond', label: 'Decision'},
    {value: 'parallelogram', label: 'I/O / blob'},
]

const DIRECTION_OPTIONS: Array<{value: FlowDirection; label: string}> = [
    {value: 'LR', label: 'Left → right'},
    {value: 'TD', label: 'Top → bottom'},
    {value: 'RL', label: 'Right → left'},
    {value: 'BT', label: 'Bottom → top'},
]

const EDGE_OPTIONS: Array<{value: EdgeStyle; label: string}> = [
    {value: 'solid', label: 'Solid'},
    {value: 'dotted', label: 'Dotted'},
    {value: 'thick', label: 'Thick'},
]

const ARROW_OPTIONS: Array<{value: SequenceArrow; label: string}> = [
    {value: 'sync', label: 'Request →'},
    {value: 'reply', label: 'Reply -->>'},
    {value: 'async', label: 'Async -->>'},
]

export default function BuilderPanel({onApply}: BuilderPanelProps): ReactNode {
    const [kind, setKind] = useState<BuilderKind>('flowchart')
    const [flow, setFlow] = useState<FlowchartDraft>(() => emptyFlowchart())
    const [sequence, setSequence] = useState<SequenceDraft>(() => emptySequence())
    const [layered, setLayered] = useState<LayeredTemplate>(() =>
        emptyLayeredTemplate(),
    )

    const apply = () => {
        if (kind === 'flowchart') onApply(buildFlowchart(flow))
        else if (kind === 'sequence') onApply(buildSequence(sequence))
        else onApply(buildLayeredArchitecture(layered))
    }

    return (
        <div className={styles.sidePanel}>
            <p className={styles.sideHint}>
                Fill in the form -- no Mermaid syntax required. Apply writes a
                complete diagram into the editor (you can still edit the text
                afterward).
            </p>

            <div className={styles.field}>
                <label htmlFor="builder-kind">Diagram type</label>
                <select
                    id="builder-kind"
                    value={kind}
                    onChange={(event) =>
                        setKind(event.target.value as BuilderKind)
                    }
                >
                    <option value="flowchart">Flowchart (nodes + edges)</option>
                    <option value="sequence">Sequence (actors + messages)</option>
                    <option value="layered">Layered architecture template</option>
                </select>
            </div>

            {kind === 'flowchart' ? (
                <FlowchartForm draft={flow} onChange={setFlow} />
            ) : null}
            {kind === 'sequence' ? (
                <SequenceForm draft={sequence} onChange={setSequence} />
            ) : null}
            {kind === 'layered' ? (
                <LayeredForm draft={layered} onChange={setLayered} />
            ) : null}

            <div className={styles.builderActions}>
                <button
                    type="button"
                    className={styles.primaryButton}
                    onClick={apply}
                >
                    Apply to editor
                </button>
            </div>
        </div>
    )
}

function FlowchartForm({
    draft,
    onChange,
}: {
    draft: FlowchartDraft
    onChange: (next: FlowchartDraft) => void
}): ReactNode {
    return (
        <div className={styles.builderBlock}>
            <div className={styles.field}>
                <label htmlFor="flow-direction">Layout</label>
                <select
                    id="flow-direction"
                    value={draft.direction}
                    onChange={(event) =>
                        onChange({
                            ...draft,
                            direction: event.target.value as FlowDirection,
                        })
                    }
                >
                    {DIRECTION_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                            {option.label}
                        </option>
                    ))}
                </select>
            </div>

            <h3 className={styles.builderHeading}>Nodes</h3>
            {draft.nodes.map((node, index) => (
                <div key={`node-${index}`} className={styles.builderRow}>
                    <input
                        aria-label={`Node ${index + 1} id`}
                        placeholder="Id"
                        value={node.id}
                        onChange={(event) => {
                            const nodes = draft.nodes.slice()
                            nodes[index] = {...node, id: event.target.value}
                            onChange({...draft, nodes})
                        }}
                    />
                    <input
                        aria-label={`Node ${index + 1} label`}
                        placeholder="Label"
                        value={node.label}
                        onChange={(event) => {
                            const nodes = draft.nodes.slice()
                            nodes[index] = {...node, label: event.target.value}
                            onChange({...draft, nodes})
                        }}
                    />
                    <select
                        aria-label={`Node ${index + 1} shape`}
                        value={node.shape}
                        onChange={(event) => {
                            const nodes = draft.nodes.slice()
                            nodes[index] = {
                                ...node,
                                shape: event.target.value as NodeShape,
                            }
                            onChange({...draft, nodes})
                        }}
                    >
                        {SHAPE_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </select>
                    <button
                        type="button"
                        className={styles.ghostButton}
                        aria-label={`Remove node ${index + 1}`}
                        onClick={() =>
                            onChange({
                                ...draft,
                                nodes: draft.nodes.filter((_, i) => i !== index),
                            })
                        }
                    >
                        Remove
                    </button>
                </div>
            ))}
            <button
                type="button"
                className={styles.secondaryButton}
                onClick={() =>
                    onChange({
                        ...draft,
                        nodes: [
                            ...draft.nodes,
                            {
                                id: `N${draft.nodes.length + 1}`,
                                label: 'New node',
                                shape: 'rect',
                            },
                        ],
                    })
                }
            >
                Add node
            </button>

            <h3 className={styles.builderHeading}>Edges</h3>
            {draft.edges.map((edge, index) => (
                <div key={`edge-${index}`} className={styles.builderRow}>
                    <input
                        aria-label={`Edge ${index + 1} from`}
                        placeholder="From id"
                        value={edge.from}
                        onChange={(event) => {
                            const edges = draft.edges.slice()
                            edges[index] = {...edge, from: event.target.value}
                            onChange({...draft, edges})
                        }}
                    />
                    <input
                        aria-label={`Edge ${index + 1} to`}
                        placeholder="To id"
                        value={edge.to}
                        onChange={(event) => {
                            const edges = draft.edges.slice()
                            edges[index] = {...edge, to: event.target.value}
                            onChange({...draft, edges})
                        }}
                    />
                    <input
                        aria-label={`Edge ${index + 1} label`}
                        placeholder="Label"
                        value={edge.label}
                        onChange={(event) => {
                            const edges = draft.edges.slice()
                            edges[index] = {...edge, label: event.target.value}
                            onChange({...draft, edges})
                        }}
                    />
                    <select
                        aria-label={`Edge ${index + 1} style`}
                        value={edge.style}
                        onChange={(event) => {
                            const edges = draft.edges.slice()
                            edges[index] = {
                                ...edge,
                                style: event.target.value as EdgeStyle,
                            }
                            onChange({...draft, edges})
                        }}
                    >
                        {EDGE_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </select>
                    <button
                        type="button"
                        className={styles.ghostButton}
                        aria-label={`Remove edge ${index + 1}`}
                        onClick={() =>
                            onChange({
                                ...draft,
                                edges: draft.edges.filter((_, i) => i !== index),
                            })
                        }
                    >
                        Remove
                    </button>
                </div>
            ))}
            <button
                type="button"
                className={styles.secondaryButton}
                onClick={() =>
                    onChange({
                        ...draft,
                        edges: [
                            ...draft.edges,
                            {
                                from: draft.nodes[0]?.id ?? '',
                                to: draft.nodes[1]?.id ?? '',
                                label: '',
                                style: 'solid',
                            },
                        ],
                    })
                }
            >
                Add edge
            </button>
        </div>
    )
}

function SequenceForm({
    draft,
    onChange,
}: {
    draft: SequenceDraft
    onChange: (next: SequenceDraft) => void
}): ReactNode {
    return (
        <div className={styles.builderBlock}>
            <h3 className={styles.builderHeading}>Participants</h3>
            {draft.participants.map((participant, index) => (
                <div key={`p-${index}`} className={styles.builderRow}>
                    <input
                        aria-label={`Participant ${index + 1} id`}
                        placeholder="Id"
                        value={participant.id}
                        onChange={(event) => {
                            const participants = draft.participants.slice()
                            participants[index] = {
                                ...participant,
                                id: event.target.value,
                            }
                            onChange({...draft, participants})
                        }}
                    />
                    <input
                        aria-label={`Participant ${index + 1} label`}
                        placeholder="Display name"
                        value={participant.label}
                        onChange={(event) => {
                            const participants = draft.participants.slice()
                            participants[index] = {
                                ...participant,
                                label: event.target.value,
                            }
                            onChange({...draft, participants})
                        }}
                    />
                    <button
                        type="button"
                        className={styles.ghostButton}
                        aria-label={`Remove participant ${index + 1}`}
                        onClick={() =>
                            onChange({
                                ...draft,
                                participants: draft.participants.filter(
                                    (_, i) => i !== index,
                                ),
                            })
                        }
                    >
                        Remove
                    </button>
                </div>
            ))}
            <button
                type="button"
                className={styles.secondaryButton}
                onClick={() =>
                    onChange({
                        ...draft,
                        participants: [
                            ...draft.participants,
                            {
                                id: `P${draft.participants.length + 1}`,
                                label: 'Participant',
                            },
                        ],
                    })
                }
            >
                Add participant
            </button>

            <h3 className={styles.builderHeading}>Messages</h3>
            {draft.messages.map((message, index) => (
                <div key={`m-${index}`} className={styles.builderRow}>
                    <input
                        aria-label={`Message ${index + 1} from`}
                        placeholder="From"
                        value={message.from}
                        onChange={(event) => {
                            const messages = draft.messages.slice()
                            messages[index] = {
                                ...message,
                                from: event.target.value,
                            }
                            onChange({...draft, messages})
                        }}
                    />
                    <input
                        aria-label={`Message ${index + 1} to`}
                        placeholder="To"
                        value={message.to}
                        onChange={(event) => {
                            const messages = draft.messages.slice()
                            messages[index] = {
                                ...message,
                                to: event.target.value,
                            }
                            onChange({...draft, messages})
                        }}
                    />
                    <input
                        aria-label={`Message ${index + 1} text`}
                        placeholder="Message"
                        value={message.text}
                        onChange={(event) => {
                            const messages = draft.messages.slice()
                            messages[index] = {
                                ...message,
                                text: event.target.value,
                            }
                            onChange({...draft, messages})
                        }}
                    />
                    <select
                        aria-label={`Message ${index + 1} arrow`}
                        value={message.arrow}
                        onChange={(event) => {
                            const messages = draft.messages.slice()
                            messages[index] = {
                                ...message,
                                arrow: event.target.value as SequenceArrow,
                            }
                            onChange({...draft, messages})
                        }}
                    >
                        {ARROW_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </select>
                    <button
                        type="button"
                        className={styles.ghostButton}
                        aria-label={`Remove message ${index + 1}`}
                        onClick={() =>
                            onChange({
                                ...draft,
                                messages: draft.messages.filter(
                                    (_, i) => i !== index,
                                ),
                            })
                        }
                    >
                        Remove
                    </button>
                </div>
            ))}
            <button
                type="button"
                className={styles.secondaryButton}
                onClick={() =>
                    onChange({
                        ...draft,
                        messages: [
                            ...draft.messages,
                            {
                                from: draft.participants[0]?.id ?? '',
                                to: draft.participants[1]?.id ?? '',
                                text: 'message',
                                arrow: 'sync',
                            },
                        ],
                    })
                }
            >
                Add message
            </button>
        </div>
    )
}

function LayeredForm({
    draft,
    onChange,
}: {
    draft: LayeredTemplate
    onChange: (next: LayeredTemplate) => void
}): ReactNode {
    return (
        <div className={styles.builderBlock}>
            <p className={styles.sideHint}>
                Names the four boxes in a clients → edge → app → data starter.
            </p>
            {(
                [
                    ['client', 'Client / user'],
                    ['edge', 'Edge / gateway'],
                    ['app', 'Application'],
                    ['data', 'Database'],
                ] as const
            ).map(([key, label]) => (
                <div key={key} className={styles.field}>
                    <label htmlFor={`layered-${key}`}>{label}</label>
                    <input
                        id={`layered-${key}`}
                        value={draft[key]}
                        onChange={(event) =>
                            onChange({...draft, [key]: event.target.value})
                        }
                    />
                </div>
            ))}
        </div>
    )
}
