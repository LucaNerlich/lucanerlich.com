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
    type BuilderDrafts,
    type BuilderKind,
    type ClassRelationKind,
    type EdgeStyle,
    type ErCardinality,
    type FlowDirection,
    type NodeShape,
    type SequenceArrow,
} from '../_lib/builders'
import {moveItem, removeAt, updateAt} from '../_lib/listOps'
import {parseSourceIntoBuilder} from '../_lib/parseSource'
import styles from '../mermaid-playground.module.css'

type BuilderPanelProps = {
    source: string
    onApply: (source: string) => void
}

type Option<V extends string | number = string | number> = {value: V; label: string}

const SHAPE_OPTIONS: Option<NodeShape>[] = [
    {value: 'rect', label: 'Rectangle'},
    {value: 'rounded', label: 'Rounded'},
    {value: 'stadium', label: 'Stadium (actor)'},
    {value: 'subroutine', label: 'API / gateway'},
    {value: 'cylinder', label: 'Database'},
    {value: 'hexagon', label: 'Queue'},
    {value: 'diamond', label: 'Decision'},
    {value: 'parallelogram', label: 'I/O / blob'},
]

const DIRECTION_OPTIONS: Option<FlowDirection>[] = [
    {value: 'LR', label: 'Left → right'},
    {value: 'TD', label: 'Top → bottom'},
    {value: 'RL', label: 'Right → left'},
    {value: 'BT', label: 'Bottom → top'},
]

const EDGE_OPTIONS: Option<EdgeStyle>[] = [
    {value: 'solid', label: 'Solid'},
    {value: 'dotted', label: 'Dotted'},
    {value: 'thick', label: 'Thick'},
]

const ARROW_OPTIONS: Option<SequenceArrow>[] = [
    {value: 'sync', label: 'Request →'},
    {value: 'reply', label: 'Reply -->>'},
    {value: 'async', label: 'Async -)'},
]

const ER_CARDINALITY: Option<ErCardinality>[] = [
    {value: '||--||', label: '1 — 1'},
    {value: '||--o{', label: '1 — N'},
    {value: '}o--||', label: 'N — 1'},
    {value: '}o--o{', label: 'N — N'},
    {value: '||--o|', label: '1 — 0..1'},
    {value: '}|--||', label: '1+ — 1'},
]

const CLASS_RELATIONS: Option<ClassRelationKind>[] = [
    {value: '<|--', label: 'Inherits'},
    {value: '*--', label: 'Composition'},
    {value: 'o--', label: 'Aggregation'},
    {value: '-->', label: 'Association'},
    {value: '..>', label: 'Dependency'},
    {value: '..|>', label: 'Realization'},
]

const MEMBER_KINDS: Option<'field' | 'method'>[] = [
    {value: 'field', label: 'Field'},
    {value: 'method', label: 'Method'},
]

const LEVEL_OPTIONS: Option<number>[] = [1, 2, 3, 4].map((level) => ({
    value: level,
    label: `Level ${level}`,
}))

// ------------------------------------------------------------------
// Form definitions
// ------------------------------------------------------------------

type Row = Record<string, unknown>
type Item = Row | string

type Field<T = Row> = {
    key: T extends string ? '' : keyof T & string
    /** Suffix of the accessible name; defaults to `key`. */
    label?: string
    placeholder?: string
    options?: readonly Option[]
}

type TopField<D> = Field<D> & {id: string; label: string}

type ListKey<D> = {[K in keyof D]: D[K] extends unknown[] ? K : never}[keyof D] & string
type ItemOf<D, K extends keyof D> = D[K] extends Array<infer T> ? T : never

type ListSpec<D, K extends string, T> = {
    key: K
    name: string
    heading?: string
    hint?: ReactNode
    add?: string
    /** Nested lists only remove rows, using this button text. */
    remove?: string
    fields: Field<T>[]
    create: (owner: D) => T
    nested?: List
}

type List = ListSpec<Row, string, Item>

type Form<D = Row> = {
    empty: () => D
    build: (draft: D) => string
    hint?: string
    fields?: TopField<D>[]
    lists?: List[]
}

function list<D, K extends ListKey<D>>(spec: ListSpec<D, K, ItemOf<D, K>>): List {
    return spec as unknown as List
}

function form<K extends BuilderKind>(spec: Form<BuilderDrafts[K]>): Form {
    return spec as unknown as Form
}

type Drafts = BuilderDrafts

const FORMS: Record<BuilderKind, Form> = {
    flowchart: form<'flowchart'>({
        empty: emptyFlowchart,
        build: buildFlowchart,
        fields: [
            {key: 'direction', id: 'flow-direction', label: 'Layout', options: DIRECTION_OPTIONS},
        ],
        lists: [
            list<Drafts['flowchart'], 'nodes'>({
                key: 'nodes',
                name: 'Node',
                heading: 'Nodes',
                fields: [
                    {key: 'id', placeholder: 'Id'},
                    {key: 'label', placeholder: 'Label'},
                    {key: 'shape', options: SHAPE_OPTIONS},
                ],
                create: (d) => ({id: `N${d.nodes.length + 1}`, label: 'New node', shape: 'rect'}),
            }),
            list<Drafts['flowchart'], 'edges'>({
                key: 'edges',
                name: 'Edge',
                heading: 'Edges',
                fields: [
                    {key: 'from', placeholder: 'From id'},
                    {key: 'to', placeholder: 'To id'},
                    {key: 'label', placeholder: 'Label'},
                    {key: 'style', options: EDGE_OPTIONS},
                ],
                create: (d) => ({
                    from: d.nodes[0]?.id ?? '',
                    to: d.nodes[1]?.id ?? '',
                    label: '',
                    style: 'solid',
                }),
            }),
        ],
    }),
    sequence: form<'sequence'>({
        empty: emptySequence,
        build: buildSequence,
        lists: [
            list<Drafts['sequence'], 'participants'>({
                key: 'participants',
                name: 'Participant',
                heading: 'Participants',
                fields: [
                    {key: 'id', placeholder: 'Id'},
                    {key: 'label', placeholder: 'Display name'},
                ],
                create: (d) => ({id: `P${d.participants.length + 1}`, label: 'Participant'}),
            }),
            list<Drafts['sequence'], 'messages'>({
                key: 'messages',
                name: 'Message',
                heading: 'Messages',
                fields: [
                    {key: 'from', placeholder: 'From'},
                    {key: 'to', placeholder: 'To'},
                    {key: 'text', placeholder: 'Message'},
                    {key: 'arrow', options: ARROW_OPTIONS},
                ],
                create: (d) => ({
                    from: d.participants[0]?.id ?? '',
                    to: d.participants[1]?.id ?? '',
                    text: 'message',
                    arrow: 'sync',
                }),
            }),
        ],
    }),
    layered: form<'layered'>({
        empty: emptyLayeredTemplate,
        build: buildLayeredArchitecture,
        hint: 'Names the four boxes in a clients → edge → app → data starter.',
        fields: [
            {key: 'client', id: 'layered-client', label: 'Client / user'},
            {key: 'edge', id: 'layered-edge', label: 'Edge / gateway'},
            {key: 'app', id: 'layered-app', label: 'Application'},
            {key: 'data', id: 'layered-data', label: 'Database'},
        ],
    }),
    er: form<'er'>({
        empty: emptyEr,
        build: buildEr,
        lists: [
            list<Drafts['er'], 'entities'>({
                key: 'entities',
                name: 'Entity',
                heading: 'Entities',
                fields: [{key: 'id', placeholder: 'ENTITY'}],
                create: (d) => ({
                    id: `E${d.entities.length + 1}`,
                    attributes: [{name: 'id', type: 'string'}],
                }),
                nested: list<Drafts['er']['entities'][number], 'attributes'>({
                    key: 'attributes',
                    name: 'attr',
                    add: 'Add attribute',
                    remove: 'Remove attr',
                    fields: [
                        {key: 'type', placeholder: 'type'},
                        {key: 'name', placeholder: 'name'},
                    ],
                    create: () => ({name: 'field', type: 'string'}),
                }),
            }),
            list<Drafts['er'], 'relations'>({
                key: 'relations',
                name: 'Relation',
                heading: 'Relations',
                fields: [
                    {key: 'from'},
                    {key: 'cardinality', options: ER_CARDINALITY},
                    {key: 'to'},
                    {key: 'label'},
                ],
                create: (d) => ({
                    from: d.entities[0]?.id ?? '',
                    to: d.entities[1]?.id ?? '',
                    label: 'rel',
                    cardinality: '||--o{',
                }),
            }),
        ],
    }),
    state: form<'state'>({
        empty: emptyState,
        build: buildState,
        lists: [
            list<Drafts['state'], 'states'>({
                key: 'states',
                name: 'State',
                heading: 'States',
                fields: [{key: ''}],
                create: (d) => `S${d.states.length + 1}`,
            }),
            list<Drafts['state'], 'transitions'>({
                key: 'transitions',
                name: 'Transition',
                heading: 'Transitions',
                hint: (
                    <>
                        Use <code>[*]</code> for start/end.
                    </>
                ),
                fields: [{key: 'from'}, {key: 'to'}, {key: 'label', placeholder: 'label'}],
                create: (d) => ({
                    from: d.states[0] ?? '[*]',
                    to: d.states[1] ?? '[*]',
                    label: '',
                }),
            }),
        ],
    }),
    class: form<'class'>({
        empty: emptyClass,
        build: buildClass,
        lists: [
            list<Drafts['class'], 'classes'>({
                key: 'classes',
                name: 'Class',
                heading: 'Classes',
                fields: [{key: 'id'}],
                create: (d) => ({id: `C${d.classes.length + 1}`, members: []}),
                nested: list<Drafts['class']['classes'][number], 'members'>({
                    key: 'members',
                    name: 'member',
                    remove: 'Remove',
                    fields: [
                        {key: 'name', label: ''},
                        {key: 'kind', options: MEMBER_KINDS},
                    ],
                    create: () => ({name: 'member', kind: 'field'}),
                }),
            }),
            list<Drafts['class'], 'relations'>({
                key: 'relations',
                name: 'Class relation',
                heading: 'Relations',
                add: 'Add relation',
                fields: [
                    {key: 'from'},
                    {key: 'kind', options: CLASS_RELATIONS},
                    {key: 'to'},
                    {key: 'label'},
                ],
                create: (d) => ({
                    from: d.classes[0]?.id ?? '',
                    to: d.classes[1]?.id ?? '',
                    kind: '<|--',
                    label: '',
                }),
            }),
        ],
    }),
    gantt: form<'gantt'>({
        empty: emptyGantt,
        build: buildGantt,
        fields: [
            {key: 'title', id: 'gantt-title', label: 'Title'},
            {key: 'section', id: 'gantt-section', label: 'Section'},
        ],
        lists: [
            list<Drafts['gantt'], 'tasks'>({
                key: 'tasks',
                name: 'Task',
                heading: 'Tasks',
                fields: [
                    {key: 'name', placeholder: 'Name'},
                    {key: 'start', placeholder: 'YYYY-MM-DD'},
                    {key: 'duration', placeholder: '5d'},
                ],
                create: (d) => ({
                    name: `Task ${d.tasks.length + 1}`,
                    start: '2026-01-01',
                    duration: '3d',
                }),
            }),
        ],
    }),
    mindmap: form<'mindmap'>({
        empty: emptyMindmap,
        build: buildMindmap,
        fields: [{key: 'root', id: 'mind-root', label: 'Root'}],
        lists: [
            list<Drafts['mindmap'], 'nodes'>({
                key: 'nodes',
                name: 'Mindmap node',
                heading: 'Nodes',
                add: 'Add node',
                fields: [{key: 'text'}, {key: 'level', options: LEVEL_OPTIONS}],
                create: () => ({text: 'Topic', level: 1}),
            }),
        ],
    }),
}

// ------------------------------------------------------------------
// Rendering
// ------------------------------------------------------------------

function Control({
    field,
    value,
    onChange,
    id,
    ariaLabel,
}: {
    field: Field
    value: unknown
    onChange: (next: string | number) => void
    id?: string
    ariaLabel?: string
}): ReactNode {
    const current = value as string | number
    if (field.options) {
        return (
            <select
                id={id}
                aria-label={ariaLabel}
                value={current}
                onChange={(event) =>
                    onChange(
                        typeof current === 'number'
                            ? Number(event.target.value)
                            : event.target.value,
                    )
                }
            >
                {field.options.map((option) => (
                    <option key={option.value} value={option.value}>
                        {option.label}
                    </option>
                ))}
            </select>
        )
    }
    return (
        <input
            id={id}
            aria-label={ariaLabel}
            placeholder={field.placeholder}
            value={current}
            onChange={(event) => onChange(event.target.value)}
        />
    )
}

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

function ListEditor({
    spec,
    owner,
    onChange,
    parent,
}: {
    spec: List
    owner: Row
    onChange: (next: Row) => void
    parent?: string
}): ReactNode {
    const items = owner[spec.key] as Item[]
    const setItems = (next: Item[]) => onChange({...owner, [spec.key]: next})
    const lower = spec.name.toLowerCase()

    return (
        <>
            {spec.heading ? <h3 className={styles.builderHeading}>{spec.heading}</h3> : null}
            {spec.hint ? <p className={styles.sideHint}>{spec.hint}</p> : null}
            {items.map((item, index) => {
                const rowName = `${parent ? `${parent} ` : ''}${spec.name} ${index + 1}`
                const setItem = (next: Item) => setItems(updateAt(items, index, next))
                const remove = () => setItems(removeAt(items, index))
                const row = (
                    <div key={index} className={styles.builderRow}>
                        {spec.fields.map((field) => {
                            const suffix = field.label ?? field.key
                            return (
                                <Control
                                    key={field.key}
                                    field={field}
                                    ariaLabel={suffix ? `${rowName} ${suffix}` : rowName}
                                    value={typeof item === 'string' ? item : item[field.key]}
                                    onChange={(next) =>
                                        setItem(
                                            typeof item === 'string'
                                                ? String(next)
                                                : {...item, [field.key]: next},
                                        )
                                    }
                                />
                            )
                        })}
                        {spec.remove ? (
                            <button type="button" className={styles.ghostButton} onClick={remove}>
                                {spec.remove}
                            </button>
                        ) : (
                            <RowControls
                                index={index}
                                total={items.length}
                                label={`${lower} ${index + 1}`}
                                onMove={(from, to) => setItems(moveItem(items, from, to))}
                                onRemove={remove}
                            />
                        )}
                    </div>
                )
                if (!spec.nested) return row
                return (
                    <div key={index} className={styles.builderStack}>
                        {row}
                        <ListEditor
                            spec={spec.nested}
                            owner={item as Row}
                            onChange={setItem}
                            parent={rowName}
                        />
                    </div>
                )
            })}
            <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => setItems([...items, spec.create(owner)])}
            >
                {spec.add ?? `Add ${lower}`}
            </button>
        </>
    )
}

function emptyDrafts(): BuilderDrafts {
    return Object.fromEntries(
        BUILDER_KINDS.map(({id}) => [id, FORMS[id].empty()]),
    ) as BuilderDrafts
}

export default function BuilderPanel({
    source,
    onApply,
}: BuilderPanelProps): ReactNode {
    const [kind, setKind] = useState<BuilderKind>('flowchart')
    const [drafts, setDrafts] = useState<BuilderDrafts>(emptyDrafts)
    const [loadNote, setLoadNote] = useState<string | null>(null)

    const spec = FORMS[kind]
    const draft: Row = drafts[kind]
    const setDraft = (next: Row) => setDrafts((prev) => ({...prev, [kind]: next}))

    const loadFromEditor = () => {
        const parsed = parseSourceIntoBuilder(source)
        if (!parsed) {
            setLoadNote(
                'Could not map the current source into a builder (unsupported or complex syntax). Forms were left unchanged.',
            )
            return
        }
        setKind(parsed.kind)
        setDrafts((prev) => ({...prev, [parsed.kind]: parsed.draft}))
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

            <div key={kind} className={styles.builderBlock}>
                {spec.hint ? <p className={styles.sideHint}>{spec.hint}</p> : null}
                {spec.fields?.map((field) => (
                    <div key={field.key} className={styles.field}>
                        <label htmlFor={field.id}>{field.label}</label>
                        <Control
                            field={field}
                            id={field.id}
                            value={draft[field.key]}
                            onChange={(next) => setDraft({...draft, [field.key]: next})}
                        />
                    </div>
                ))}
                {spec.lists?.map((entry) => (
                    <ListEditor
                        key={entry.key}
                        spec={entry}
                        owner={draft}
                        onChange={setDraft}
                    />
                ))}
            </div>

            {loadNote ? (
                <p className={styles.sideHint} role="status">
                    {loadNote}
                </p>
            ) : null}

            <div className={styles.builderActions}>
                <button
                    type="button"
                    className={styles.primaryButton}
                    onClick={() => onApply(spec.build(draft))}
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
