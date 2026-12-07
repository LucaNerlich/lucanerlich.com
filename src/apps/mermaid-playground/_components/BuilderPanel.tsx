import {useState, type ReactNode} from 'react'
import {
    BUILDER_KINDS,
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
    type BuilderKind,
    type ClassDraft,
    type ClassRelationKind,
    type EdgeStyle,
    type ErCardinality,
    type ErDraft,
    type FlowDirection,
    type FlowchartDraft,
    type GanttDraft,
    type LayeredTemplate,
    type MindmapDraft,
    type NodeShape,
    type SequenceArrow,
    type SequenceDraft,
    type StateDraft,
} from '../_lib/builders'
import {moveItem, removeAt, updateAt} from '../_lib/listOps'
import {parseSourceIntoBuilder} from '../_lib/parseSource'
import styles from '../mermaid-playground.module.css'

type BuilderPanelProps = {
    source: string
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

const ER_CARDINALITY: Array<{value: ErCardinality; label: string}> = [
    {value: '||--||', label: '1 — 1'},
    {value: '||--o{', label: '1 — N'},
    {value: '}o--||', label: 'N — 1'},
    {value: '}o--o{', label: 'N — N'},
    {value: '||--o|', label: '1 — 0..1'},
    {value: '}|--||', label: '1+ — 1'},
]

const CLASS_RELATIONS: Array<{value: ClassRelationKind; label: string}> = [
    {value: '<|--', label: 'Inherits'},
    {value: '*--', label: 'Composition'},
    {value: 'o--', label: 'Aggregation'},
    {value: '-->', label: 'Association'},
    {value: '..>', label: 'Dependency'},
    {value: '..|>', label: 'Realization'},
]

function RowControls({
    index,
    total,
    onMove,
    onRemove,
    label,
}: {
    index: number
    total: number
    onMove: (from: number, to: number) => void
    onRemove: () => void
    label: string
}): ReactNode {
    return (
        <div className={styles.rowControls}>
            <button
                type="button"
                className={styles.ghostButton}
                aria-label={`Move ${label} up`}
                disabled={index === 0}
                onClick={() => onMove(index, index - 1)}
            >
                ↑
            </button>
            <button
                type="button"
                className={styles.ghostButton}
                aria-label={`Move ${label} down`}
                disabled={index >= total - 1}
                onClick={() => onMove(index, index + 1)}
            >
                ↓
            </button>
            <button
                type="button"
                className={styles.ghostButton}
                aria-label={`Remove ${label}`}
                onClick={onRemove}
            >
                Remove
            </button>
        </div>
    )
}

export default function BuilderPanel({
    source,
    onApply,
}: BuilderPanelProps): ReactNode {
    const [kind, setKind] = useState<BuilderKind>('flowchart')
    const [flow, setFlow] = useState<FlowchartDraft>(() => emptyFlowchart())
    const [sequence, setSequence] = useState<SequenceDraft>(() => emptySequence())
    const [layered, setLayered] = useState<LayeredTemplate>(() =>
        emptyLayeredTemplate(),
    )
    const [er, setEr] = useState<ErDraft>(() => emptyEr())
    const [state, setState] = useState<StateDraft>(() => emptyState())
    const [classDraft, setClassDraft] = useState<ClassDraft>(() => emptyClass())
    const [gantt, setGantt] = useState<GanttDraft>(() => emptyGantt())
    const [mindmap, setMindmap] = useState<MindmapDraft>(() => emptyMindmap())
    const [loadNote, setLoadNote] = useState<string | null>(null)

    const apply = () => {
        switch (kind) {
            case 'flowchart':
                onApply(buildFlowchart(flow))
                break
            case 'sequence':
                onApply(buildSequence(sequence))
                break
            case 'layered':
                onApply(buildLayeredArchitecture(layered))
                break
            case 'er':
                onApply(buildEr(er))
                break
            case 'state':
                onApply(buildState(state))
                break
            case 'class':
                onApply(buildClass(classDraft))
                break
            case 'gantt':
                onApply(buildGantt(gantt))
                break
            case 'mindmap':
                onApply(buildMindmap(mindmap))
                break
        }
    }

    const loadFromEditor = () => {
        const parsed = parseSourceIntoBuilder(source)
        if (!parsed) {
            setLoadNote(
                'Could not map the current source into a builder (unsupported or complex syntax). Forms were left unchanged.',
            )
            return
        }
        setKind(parsed.kind)
        switch (parsed.kind) {
            case 'flowchart':
                setFlow(parsed.draft)
                break
            case 'sequence':
                setSequence(parsed.draft)
                break
            case 'er':
                setEr(parsed.draft)
                break
            case 'state':
                setState(parsed.draft)
                break
            case 'class':
                setClassDraft(parsed.draft)
                break
            case 'gantt':
                setGantt(parsed.draft)
                break
            case 'mindmap':
                setMindmap(parsed.draft)
                break
        }
        setLoadNote(`Loaded ${parsed.kind} fields from the editor (best effort).`)
    }

    return (
        <div className={styles.sidePanel}>
            <p className={styles.sideHint}>
                Fill in the form -- no Mermaid syntax required. Apply writes a
                complete diagram into the editor. Use Load from editor to
                hydrate fields from the current source when possible.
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
                    {BUILDER_KINDS.map((entry) => (
                        <option key={entry.id} value={entry.id}>
                            {entry.label}
                        </option>
                    ))}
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
            {kind === 'er' ? <ErForm draft={er} onChange={setEr} /> : null}
            {kind === 'state' ? (
                <StateForm draft={state} onChange={setState} />
            ) : null}
            {kind === 'class' ? (
                <ClassForm draft={classDraft} onChange={setClassDraft} />
            ) : null}
            {kind === 'gantt' ? (
                <GanttForm draft={gantt} onChange={setGantt} />
            ) : null}
            {kind === 'mindmap' ? (
                <MindmapForm draft={mindmap} onChange={setMindmap} />
            ) : null}

            {loadNote ? (
                <p className={styles.sideHint} role="status">
                    {loadNote}
                </p>
            ) : null}

            <div className={styles.builderActions}>
                <button
                    type="button"
                    className={styles.primaryButton}
                    onClick={apply}
                >
                    Apply to editor
                </button>
                <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={loadFromEditor}
                >
                    Load from editor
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
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                nodes: updateAt(draft.nodes, index, {
                                    ...node,
                                    id: event.target.value,
                                }),
                            })
                        }
                    />
                    <input
                        aria-label={`Node ${index + 1} label`}
                        placeholder="Label"
                        value={node.label}
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                nodes: updateAt(draft.nodes, index, {
                                    ...node,
                                    label: event.target.value,
                                }),
                            })
                        }
                    />
                    <select
                        aria-label={`Node ${index + 1} shape`}
                        value={node.shape}
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                nodes: updateAt(draft.nodes, index, {
                                    ...node,
                                    shape: event.target.value as NodeShape,
                                }),
                            })
                        }
                    >
                        {SHAPE_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </select>
                    <RowControls
                        index={index}
                        total={draft.nodes.length}
                        label={`node ${index + 1}`}
                        onMove={(from, to) =>
                            onChange({
                                ...draft,
                                nodes: moveItem(draft.nodes, from, to),
                            })
                        }
                        onRemove={() =>
                            onChange({
                                ...draft,
                                nodes: removeAt(draft.nodes, index),
                            })
                        }
                    />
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
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                edges: updateAt(draft.edges, index, {
                                    ...edge,
                                    from: event.target.value,
                                }),
                            })
                        }
                    />
                    <input
                        aria-label={`Edge ${index + 1} to`}
                        placeholder="To id"
                        value={edge.to}
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                edges: updateAt(draft.edges, index, {
                                    ...edge,
                                    to: event.target.value,
                                }),
                            })
                        }
                    />
                    <input
                        aria-label={`Edge ${index + 1} label`}
                        placeholder="Label"
                        value={edge.label}
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                edges: updateAt(draft.edges, index, {
                                    ...edge,
                                    label: event.target.value,
                                }),
                            })
                        }
                    />
                    <select
                        aria-label={`Edge ${index + 1} style`}
                        value={edge.style}
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                edges: updateAt(draft.edges, index, {
                                    ...edge,
                                    style: event.target.value as EdgeStyle,
                                }),
                            })
                        }
                    >
                        {EDGE_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </select>
                    <RowControls
                        index={index}
                        total={draft.edges.length}
                        label={`edge ${index + 1}`}
                        onMove={(from, to) =>
                            onChange({
                                ...draft,
                                edges: moveItem(draft.edges, from, to),
                            })
                        }
                        onRemove={() =>
                            onChange({
                                ...draft,
                                edges: removeAt(draft.edges, index),
                            })
                        }
                    />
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
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                participants: updateAt(
                                    draft.participants,
                                    index,
                                    {...participant, id: event.target.value},
                                ),
                            })
                        }
                    />
                    <input
                        aria-label={`Participant ${index + 1} label`}
                        placeholder="Display name"
                        value={participant.label}
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                participants: updateAt(
                                    draft.participants,
                                    index,
                                    {...participant, label: event.target.value},
                                ),
                            })
                        }
                    />
                    <RowControls
                        index={index}
                        total={draft.participants.length}
                        label={`participant ${index + 1}`}
                        onMove={(from, to) =>
                            onChange({
                                ...draft,
                                participants: moveItem(
                                    draft.participants,
                                    from,
                                    to,
                                ),
                            })
                        }
                        onRemove={() =>
                            onChange({
                                ...draft,
                                participants: removeAt(
                                    draft.participants,
                                    index,
                                ),
                            })
                        }
                    />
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
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                messages: updateAt(draft.messages, index, {
                                    ...message,
                                    from: event.target.value,
                                }),
                            })
                        }
                    />
                    <input
                        aria-label={`Message ${index + 1} to`}
                        placeholder="To"
                        value={message.to}
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                messages: updateAt(draft.messages, index, {
                                    ...message,
                                    to: event.target.value,
                                }),
                            })
                        }
                    />
                    <input
                        aria-label={`Message ${index + 1} text`}
                        placeholder="Message"
                        value={message.text}
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                messages: updateAt(draft.messages, index, {
                                    ...message,
                                    text: event.target.value,
                                }),
                            })
                        }
                    />
                    <select
                        aria-label={`Message ${index + 1} arrow`}
                        value={message.arrow}
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                messages: updateAt(draft.messages, index, {
                                    ...message,
                                    arrow: event.target.value as SequenceArrow,
                                }),
                            })
                        }
                    >
                        {ARROW_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </select>
                    <RowControls
                        index={index}
                        total={draft.messages.length}
                        label={`message ${index + 1}`}
                        onMove={(from, to) =>
                            onChange({
                                ...draft,
                                messages: moveItem(draft.messages, from, to),
                            })
                        }
                        onRemove={() =>
                            onChange({
                                ...draft,
                                messages: removeAt(draft.messages, index),
                            })
                        }
                    />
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

function ErForm({
    draft,
    onChange,
}: {
    draft: ErDraft
    onChange: (next: ErDraft) => void
}): ReactNode {
    return (
        <div className={styles.builderBlock}>
            <h3 className={styles.builderHeading}>Entities</h3>
            {draft.entities.map((entity, index) => (
                <div key={`ent-${index}`} className={styles.builderStack}>
                    <div className={styles.builderRow}>
                        <input
                            aria-label={`Entity ${index + 1} id`}
                            placeholder="ENTITY"
                            value={entity.id}
                            onChange={(event) =>
                                onChange({
                                    ...draft,
                                    entities: updateAt(draft.entities, index, {
                                        ...entity,
                                        id: event.target.value,
                                    }),
                                })
                            }
                        />
                        <RowControls
                            index={index}
                            total={draft.entities.length}
                            label={`entity ${index + 1}`}
                            onMove={(from, to) =>
                                onChange({
                                    ...draft,
                                    entities: moveItem(
                                        draft.entities,
                                        from,
                                        to,
                                    ),
                                })
                            }
                            onRemove={() =>
                                onChange({
                                    ...draft,
                                    entities: removeAt(draft.entities, index),
                                })
                            }
                        />
                    </div>
                    {entity.attributes.map((attr, attrIndex) => (
                        <div
                            key={`attr-${index}-${attrIndex}`}
                            className={styles.builderRow}
                        >
                            <input
                                aria-label={`Entity ${index + 1} attr ${attrIndex + 1} type`}
                                placeholder="type"
                                value={attr.type}
                                onChange={(event) => {
                                    const attributes = updateAt(
                                        entity.attributes,
                                        attrIndex,
                                        {...attr, type: event.target.value},
                                    )
                                    onChange({
                                        ...draft,
                                        entities: updateAt(
                                            draft.entities,
                                            index,
                                            {...entity, attributes},
                                        ),
                                    })
                                }}
                            />
                            <input
                                aria-label={`Entity ${index + 1} attr ${attrIndex + 1} name`}
                                placeholder="name"
                                value={attr.name}
                                onChange={(event) => {
                                    const attributes = updateAt(
                                        entity.attributes,
                                        attrIndex,
                                        {...attr, name: event.target.value},
                                    )
                                    onChange({
                                        ...draft,
                                        entities: updateAt(
                                            draft.entities,
                                            index,
                                            {...entity, attributes},
                                        ),
                                    })
                                }}
                            />
                            <button
                                type="button"
                                className={styles.ghostButton}
                                onClick={() =>
                                    onChange({
                                        ...draft,
                                        entities: updateAt(
                                            draft.entities,
                                            index,
                                            {
                                                ...entity,
                                                attributes: removeAt(
                                                    entity.attributes,
                                                    attrIndex,
                                                ),
                                            },
                                        ),
                                    })
                                }
                            >
                                Remove attr
                            </button>
                        </div>
                    ))}
                    <button
                        type="button"
                        className={styles.secondaryButton}
                        onClick={() =>
                            onChange({
                                ...draft,
                                entities: updateAt(draft.entities, index, {
                                    ...entity,
                                    attributes: [
                                        ...entity.attributes,
                                        {name: 'field', type: 'string'},
                                    ],
                                }),
                            })
                        }
                    >
                        Add attribute
                    </button>
                </div>
            ))}
            <button
                type="button"
                className={styles.secondaryButton}
                onClick={() =>
                    onChange({
                        ...draft,
                        entities: [
                            ...draft.entities,
                            {
                                id: `E${draft.entities.length + 1}`,
                                attributes: [{name: 'id', type: 'string'}],
                            },
                        ],
                    })
                }
            >
                Add entity
            </button>

            <h3 className={styles.builderHeading}>Relations</h3>
            {draft.relations.map((relation, index) => (
                <div key={`rel-${index}`} className={styles.builderRow}>
                    <input
                        aria-label={`Relation ${index + 1} from`}
                        value={relation.from}
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                relations: updateAt(draft.relations, index, {
                                    ...relation,
                                    from: event.target.value,
                                }),
                            })
                        }
                    />
                    <select
                        aria-label={`Relation ${index + 1} cardinality`}
                        value={relation.cardinality}
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                relations: updateAt(draft.relations, index, {
                                    ...relation,
                                    cardinality: event.target
                                        .value as ErCardinality,
                                }),
                            })
                        }
                    >
                        {ER_CARDINALITY.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </select>
                    <input
                        aria-label={`Relation ${index + 1} to`}
                        value={relation.to}
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                relations: updateAt(draft.relations, index, {
                                    ...relation,
                                    to: event.target.value,
                                }),
                            })
                        }
                    />
                    <input
                        aria-label={`Relation ${index + 1} label`}
                        value={relation.label}
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                relations: updateAt(draft.relations, index, {
                                    ...relation,
                                    label: event.target.value,
                                }),
                            })
                        }
                    />
                    <RowControls
                        index={index}
                        total={draft.relations.length}
                        label={`relation ${index + 1}`}
                        onMove={(from, to) =>
                            onChange({
                                ...draft,
                                relations: moveItem(draft.relations, from, to),
                            })
                        }
                        onRemove={() =>
                            onChange({
                                ...draft,
                                relations: removeAt(draft.relations, index),
                            })
                        }
                    />
                </div>
            ))}
            <button
                type="button"
                className={styles.secondaryButton}
                onClick={() =>
                    onChange({
                        ...draft,
                        relations: [
                            ...draft.relations,
                            {
                                from: draft.entities[0]?.id ?? '',
                                to: draft.entities[1]?.id ?? '',
                                label: 'rel',
                                cardinality: '||--o{',
                            },
                        ],
                    })
                }
            >
                Add relation
            </button>
        </div>
    )
}

function StateForm({
    draft,
    onChange,
}: {
    draft: StateDraft
    onChange: (next: StateDraft) => void
}): ReactNode {
    return (
        <div className={styles.builderBlock}>
            <h3 className={styles.builderHeading}>States</h3>
            {draft.states.map((state, index) => (
                <div key={`st-${index}`} className={styles.builderRow}>
                    <input
                        aria-label={`State ${index + 1}`}
                        value={state}
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                states: updateAt(
                                    draft.states,
                                    index,
                                    event.target.value,
                                ),
                            })
                        }
                    />
                    <RowControls
                        index={index}
                        total={draft.states.length}
                        label={`state ${index + 1}`}
                        onMove={(from, to) =>
                            onChange({
                                ...draft,
                                states: moveItem(draft.states, from, to),
                            })
                        }
                        onRemove={() =>
                            onChange({
                                ...draft,
                                states: removeAt(draft.states, index),
                            })
                        }
                    />
                </div>
            ))}
            <button
                type="button"
                className={styles.secondaryButton}
                onClick={() =>
                    onChange({
                        ...draft,
                        states: [...draft.states, `S${draft.states.length + 1}`],
                    })
                }
            >
                Add state
            </button>

            <h3 className={styles.builderHeading}>Transitions</h3>
            <p className={styles.sideHint}>
                Use <code>[*]</code> for start/end.
            </p>
            {draft.transitions.map((transition, index) => (
                <div key={`tr-${index}`} className={styles.builderRow}>
                    <input
                        aria-label={`Transition ${index + 1} from`}
                        value={transition.from}
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                transitions: updateAt(
                                    draft.transitions,
                                    index,
                                    {...transition, from: event.target.value},
                                ),
                            })
                        }
                    />
                    <input
                        aria-label={`Transition ${index + 1} to`}
                        value={transition.to}
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                transitions: updateAt(
                                    draft.transitions,
                                    index,
                                    {...transition, to: event.target.value},
                                ),
                            })
                        }
                    />
                    <input
                        aria-label={`Transition ${index + 1} label`}
                        placeholder="label"
                        value={transition.label}
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                transitions: updateAt(
                                    draft.transitions,
                                    index,
                                    {...transition, label: event.target.value},
                                ),
                            })
                        }
                    />
                    <RowControls
                        index={index}
                        total={draft.transitions.length}
                        label={`transition ${index + 1}`}
                        onMove={(from, to) =>
                            onChange({
                                ...draft,
                                transitions: moveItem(
                                    draft.transitions,
                                    from,
                                    to,
                                ),
                            })
                        }
                        onRemove={() =>
                            onChange({
                                ...draft,
                                transitions: removeAt(draft.transitions, index),
                            })
                        }
                    />
                </div>
            ))}
            <button
                type="button"
                className={styles.secondaryButton}
                onClick={() =>
                    onChange({
                        ...draft,
                        transitions: [
                            ...draft.transitions,
                            {
                                from: draft.states[0] ?? '[*]',
                                to: draft.states[1] ?? '[*]',
                                label: '',
                            },
                        ],
                    })
                }
            >
                Add transition
            </button>
        </div>
    )
}

function ClassForm({
    draft,
    onChange,
}: {
    draft: ClassDraft
    onChange: (next: ClassDraft) => void
}): ReactNode {
    return (
        <div className={styles.builderBlock}>
            <h3 className={styles.builderHeading}>Classes</h3>
            {draft.classes.map((node, index) => (
                <div key={`cls-${index}`} className={styles.builderStack}>
                    <div className={styles.builderRow}>
                        <input
                            aria-label={`Class ${index + 1} id`}
                            value={node.id}
                            onChange={(event) =>
                                onChange({
                                    ...draft,
                                    classes: updateAt(draft.classes, index, {
                                        ...node,
                                        id: event.target.value,
                                    }),
                                })
                            }
                        />
                        <RowControls
                            index={index}
                            total={draft.classes.length}
                            label={`class ${index + 1}`}
                            onMove={(from, to) =>
                                onChange({
                                    ...draft,
                                    classes: moveItem(draft.classes, from, to),
                                })
                            }
                            onRemove={() =>
                                onChange({
                                    ...draft,
                                    classes: removeAt(draft.classes, index),
                                })
                            }
                        />
                    </div>
                    {node.members.map((member, memberIndex) => (
                        <div
                            key={`mem-${index}-${memberIndex}`}
                            className={styles.builderRow}
                        >
                            <input
                                aria-label={`Class ${index + 1} member ${memberIndex + 1}`}
                                value={member.name}
                                onChange={(event) => {
                                    const members = updateAt(
                                        node.members,
                                        memberIndex,
                                        {...member, name: event.target.value},
                                    )
                                    onChange({
                                        ...draft,
                                        classes: updateAt(
                                            draft.classes,
                                            index,
                                            {...node, members},
                                        ),
                                    })
                                }}
                            />
                            <select
                                aria-label={`Class ${index + 1} member ${memberIndex + 1} kind`}
                                value={member.kind}
                                onChange={(event) => {
                                    const members = updateAt(
                                        node.members,
                                        memberIndex,
                                        {
                                            ...member,
                                            kind: event.target.value as
                                                | 'field'
                                                | 'method',
                                        },
                                    )
                                    onChange({
                                        ...draft,
                                        classes: updateAt(
                                            draft.classes,
                                            index,
                                            {...node, members},
                                        ),
                                    })
                                }}
                            >
                                <option value="field">Field</option>
                                <option value="method">Method</option>
                            </select>
                            <button
                                type="button"
                                className={styles.ghostButton}
                                onClick={() =>
                                    onChange({
                                        ...draft,
                                        classes: updateAt(
                                            draft.classes,
                                            index,
                                            {
                                                ...node,
                                                members: removeAt(
                                                    node.members,
                                                    memberIndex,
                                                ),
                                            },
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
                                classes: updateAt(draft.classes, index, {
                                    ...node,
                                    members: [
                                        ...node.members,
                                        {name: 'member', kind: 'field'},
                                    ],
                                }),
                            })
                        }
                    >
                        Add member
                    </button>
                </div>
            ))}
            <button
                type="button"
                className={styles.secondaryButton}
                onClick={() =>
                    onChange({
                        ...draft,
                        classes: [
                            ...draft.classes,
                            {
                                id: `C${draft.classes.length + 1}`,
                                members: [],
                            },
                        ],
                    })
                }
            >
                Add class
            </button>

            <h3 className={styles.builderHeading}>Relations</h3>
            {draft.relations.map((relation, index) => (
                <div key={`cr-${index}`} className={styles.builderRow}>
                    <input
                        aria-label={`Class relation ${index + 1} from`}
                        value={relation.from}
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                relations: updateAt(draft.relations, index, {
                                    ...relation,
                                    from: event.target.value,
                                }),
                            })
                        }
                    />
                    <select
                        aria-label={`Class relation ${index + 1} kind`}
                        value={relation.kind}
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                relations: updateAt(draft.relations, index, {
                                    ...relation,
                                    kind: event.target
                                        .value as ClassRelationKind,
                                }),
                            })
                        }
                    >
                        {CLASS_RELATIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </select>
                    <input
                        aria-label={`Class relation ${index + 1} to`}
                        value={relation.to}
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                relations: updateAt(draft.relations, index, {
                                    ...relation,
                                    to: event.target.value,
                                }),
                            })
                        }
                    />
                    <input
                        aria-label={`Class relation ${index + 1} label`}
                        value={relation.label}
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                relations: updateAt(draft.relations, index, {
                                    ...relation,
                                    label: event.target.value,
                                }),
                            })
                        }
                    />
                    <RowControls
                        index={index}
                        total={draft.relations.length}
                        label={`class relation ${index + 1}`}
                        onMove={(from, to) =>
                            onChange({
                                ...draft,
                                relations: moveItem(draft.relations, from, to),
                            })
                        }
                        onRemove={() =>
                            onChange({
                                ...draft,
                                relations: removeAt(draft.relations, index),
                            })
                        }
                    />
                </div>
            ))}
            <button
                type="button"
                className={styles.secondaryButton}
                onClick={() =>
                    onChange({
                        ...draft,
                        relations: [
                            ...draft.relations,
                            {
                                from: draft.classes[0]?.id ?? '',
                                to: draft.classes[1]?.id ?? '',
                                kind: '<|--',
                                label: '',
                            },
                        ],
                    })
                }
            >
                Add relation
            </button>
        </div>
    )
}

function GanttForm({
    draft,
    onChange,
}: {
    draft: GanttDraft
    onChange: (next: GanttDraft) => void
}): ReactNode {
    return (
        <div className={styles.builderBlock}>
            <div className={styles.field}>
                <label htmlFor="gantt-title">Title</label>
                <input
                    id="gantt-title"
                    value={draft.title}
                    onChange={(event) =>
                        onChange({...draft, title: event.target.value})
                    }
                />
            </div>
            <div className={styles.field}>
                <label htmlFor="gantt-section">Section</label>
                <input
                    id="gantt-section"
                    value={draft.section}
                    onChange={(event) =>
                        onChange({...draft, section: event.target.value})
                    }
                />
            </div>
            <h3 className={styles.builderHeading}>Tasks</h3>
            {draft.tasks.map((task, index) => (
                <div key={`task-${index}`} className={styles.builderRow}>
                    <input
                        aria-label={`Task ${index + 1} name`}
                        placeholder="Name"
                        value={task.name}
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                tasks: updateAt(draft.tasks, index, {
                                    ...task,
                                    name: event.target.value,
                                }),
                            })
                        }
                    />
                    <input
                        aria-label={`Task ${index + 1} start`}
                        placeholder="YYYY-MM-DD"
                        value={task.start}
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                tasks: updateAt(draft.tasks, index, {
                                    ...task,
                                    start: event.target.value,
                                }),
                            })
                        }
                    />
                    <input
                        aria-label={`Task ${index + 1} duration`}
                        placeholder="5d"
                        value={task.duration}
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                tasks: updateAt(draft.tasks, index, {
                                    ...task,
                                    duration: event.target.value,
                                }),
                            })
                        }
                    />
                    <RowControls
                        index={index}
                        total={draft.tasks.length}
                        label={`task ${index + 1}`}
                        onMove={(from, to) =>
                            onChange({
                                ...draft,
                                tasks: moveItem(draft.tasks, from, to),
                            })
                        }
                        onRemove={() =>
                            onChange({
                                ...draft,
                                tasks: removeAt(draft.tasks, index),
                            })
                        }
                    />
                </div>
            ))}
            <button
                type="button"
                className={styles.secondaryButton}
                onClick={() =>
                    onChange({
                        ...draft,
                        tasks: [
                            ...draft.tasks,
                            {
                                name: `Task ${draft.tasks.length + 1}`,
                                start: '2026-01-01',
                                duration: '3d',
                            },
                        ],
                    })
                }
            >
                Add task
            </button>
        </div>
    )
}

function MindmapForm({
    draft,
    onChange,
}: {
    draft: MindmapDraft
    onChange: (next: MindmapDraft) => void
}): ReactNode {
    return (
        <div className={styles.builderBlock}>
            <div className={styles.field}>
                <label htmlFor="mind-root">Root</label>
                <input
                    id="mind-root"
                    value={draft.root}
                    onChange={(event) =>
                        onChange({...draft, root: event.target.value})
                    }
                />
            </div>
            <h3 className={styles.builderHeading}>Nodes</h3>
            {draft.nodes.map((node, index) => (
                <div key={`mn-${index}`} className={styles.builderRow}>
                    <input
                        aria-label={`Mindmap node ${index + 1} text`}
                        value={node.text}
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                nodes: updateAt(draft.nodes, index, {
                                    ...node,
                                    text: event.target.value,
                                }),
                            })
                        }
                    />
                    <select
                        aria-label={`Mindmap node ${index + 1} level`}
                        value={node.level}
                        onChange={(event) =>
                            onChange({
                                ...draft,
                                nodes: updateAt(draft.nodes, index, {
                                    ...node,
                                    level: Number(event.target.value),
                                }),
                            })
                        }
                    >
                        {[1, 2, 3, 4].map((level) => (
                            <option key={level} value={level}>
                                Level {level}
                            </option>
                        ))}
                    </select>
                    <RowControls
                        index={index}
                        total={draft.nodes.length}
                        label={`mindmap node ${index + 1}`}
                        onMove={(from, to) =>
                            onChange({
                                ...draft,
                                nodes: moveItem(draft.nodes, from, to),
                            })
                        }
                        onRemove={() =>
                            onChange({
                                ...draft,
                                nodes: removeAt(draft.nodes, index),
                            })
                        }
                    />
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
                            {text: 'Topic', level: 1},
                        ],
                    })
                }
            >
                Add node
            </button>
        </div>
    )
}
