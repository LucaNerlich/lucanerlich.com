/**
 * Curated "start from" gallery entries with tips and cookbook deep links.
 */

import {SNIPPETS, type Snippet, type SnippetCategory} from './snippets'

export type GalleryTip = {
    diagramType: string
    tip: string
    guideHref: string
    guideLabel: string
}

export type GalleryItem = Snippet & {
    tip?: string
    guideHref?: string
    guideLabel?: string
    previewLines?: number
}

const TIPS: Partial<
    Record<
        string,
        {tip: string; guideHref: string; guideLabel: string}
    >
> = {
    'flow-basic': {
        tip: 'Use stadium shape for actors and diamonds for decisions.',
        guideHref: '/building-for-the-web/mermaid-diagrams/#flowcharts',
        guideLabel: 'Flowcharts guide',
    },
    'flow-request-path': {
        tip: 'Keep request paths left-to-right so hops read like a timeline.',
        guideHref: '/building-for-the-web/mermaid-architecture-blocks/',
        guideLabel: 'Architecture cookbook',
    },
    'flow-subgraphs': {
        tip: 'Subgraphs are boundaries -- name them for the trust domain, not the tech.',
        guideHref:
            '/building-for-the-web/mermaid-architecture-blocks/#groups-and-subgraphs',
        guideLabel: 'Groups & subgraphs',
    },
    'flow-auth': {
        tip: 'Show the edge validating tokens before the app sees the request.',
        guideHref:
            '/building-for-the-web/mermaid-architecture-blocks/#auth-at-the-edge',
        guideLabel: 'Auth at the edge',
    },
    'flow-queues': {
        tip: 'Dotted arrows work well for async consume paths.',
        guideHref:
            '/building-for-the-web/mermaid-architecture-blocks/#queues-and-workers',
        guideLabel: 'Queues & workers',
    },
    'seq-auth': {
        tip: 'Name participants once, then keep messages short.',
        guideHref: '/building-for-the-web/mermaid-diagrams/#sequence-diagrams',
        guideLabel: 'Sequence diagrams',
    },
    'seq-order': {
        tip: 'Reply arrows (-->>) make request/response pairs obvious.',
        guideHref: '/building-for-the-web/mermaid-diagrams/#sequence-diagrams',
        guideLabel: 'Sequence diagrams',
    },
    'c4-context': {
        tip: 'C4 context stays at people and systems -- defer containers.',
        guideHref: '/building-for-the-web/mermaid-diagrams/#c4-diagrams',
        guideLabel: 'C4 diagrams',
    },
    'c4-containers': {
        tip: 'One System_Boundary keeps the shop internals readable.',
        guideHref: '/building-for-the-web/mermaid-diagrams/#c4-diagrams',
        guideLabel: 'C4 diagrams',
    },
    'state-simple': {
        tip: 'Always connect [*] for start and end so the lifecycle is closed.',
        guideHref: '/building-for-the-web/mermaid-diagrams/#state-diagrams',
        guideLabel: 'State diagrams',
    },
    'er-simple': {
        tip: 'Cardinality tokens encode 1:1 / 1:N without prose.',
        guideHref:
            '/building-for-the-web/mermaid-diagrams/#entity-relationship-diagrams',
        guideLabel: 'ER diagrams',
    },
    'arch-beta': {
        tip: 'architecture-beta icons: cloud, database, disk, internet, server, blank. Other packs (fa:, logos:) need a custom Pele icons resolver.',
        guideHref:
            '/building-for-the-web/mermaid-architecture-blocks/#architecture-cloud-edge',
        guideLabel: 'Cloud edge and data plane',
    },
    'arch-beta-multi-group': {
        tip: 'Name each group for a trust or runtime boundary, then place services with `in`.',
        guideHref:
            '/building-for-the-web/mermaid-architecture-blocks/#architecture-multi-group',
        guideLabel: 'Multi-group topology',
    },
    'arch-beta-db-server': {
        tip: 'Fan storage and database onto a server with T/B and L/R edges -- classic architecture-beta layout.',
        guideHref:
            '/building-for-the-web/mermaid-architecture-blocks/#architecture-db-server',
        guideLabel: 'Database and server',
    },
    'arch-beta-edge-sides': {
        tip: 'Every edge needs a side: `id:SIDE -- SIDE:id` with L, R, T, or B.',
        guideHref:
            '/building-for-the-web/mermaid-architecture-blocks/#architecture-edge-sides',
        guideLabel: 'Edge sides',
    },
    'arch-beta-blank': {
        tip: '`blank` is a real built-in icon -- use it for unlabeled hops or placeholders.',
        guideHref:
            '/building-for-the-web/mermaid-architecture-blocks/#architecture-blank-icon',
        guideLabel: 'Blank icon',
    },
    'arch-beta-nested': {
        tip: 'Nest groups with `in parentId`. Child groups often use `blank` so the outer cloud icon stays primary.',
        guideHref:
            '/building-for-the-web/mermaid-architecture-blocks/#architecture-nested-groups',
        guideLabel: 'Nested groups',
    },
    'arch-beta-three-tier': {
        tip: 'Smallest useful icon stack: internet client, server app, database.',
        guideHref:
            '/building-for-the-web/mermaid-architecture-blocks/#architecture-three-tier',
        guideLabel: 'Three-tier with icons',
    },
    'arch-beta-cdn-origin': {
        tip: 'Put CDN on `internet`, origin on `server`, then fan to `disk` and `database`.',
        guideHref:
            '/building-for-the-web/mermaid-architecture-blocks/#architecture-cdn-origin',
        guideLabel: 'CDN and origin',
    },
    'arch-beta-cache-db': {
        tip: 'Reuse `disk` as a cache glyph when you do not have a dedicated cache icon.',
        guideHref:
            '/building-for-the-web/mermaid-architecture-blocks/#architecture-cache-db',
        guideLabel: 'Cache in front of database',
    },
    'arch-beta-dual-client': {
        tip: 'Multiple `internet` clients can share one `server` without inventing extra icons.',
        guideHref:
            '/building-for-the-web/mermaid-architecture-blocks/#architecture-dual-client',
        guideLabel: 'Dual-client API',
    },
    'arch-beta-icon-roster': {
        tip: 'Group icon is `cloud`; services show internet, server, database, disk, and blank.',
        guideHref:
            '/building-for-the-web/mermaid-architecture-blocks/#architecture-icon-roster',
        guideLabel: 'Icon roster',
    },
}

const EXTRA_GALLERY: GalleryItem[] = [
    {
        id: 'class-basic',
        title: 'Class inheritance',
        description: 'Animal ← Dog with members',
        category: 'other',
        tip: 'Use <|-- for inheritance and keep member lists short.',
        guideHref: '/building-for-the-web/mermaid-diagrams/#class-diagrams',
        guideLabel: 'Class diagrams',
        source: `classDiagram
    class Animal {
        +String name
        +speak()
    }
    class Dog {
        +bark()
    }
    Animal <|-- Dog
`,
    },
    {
        id: 'gantt-basic',
        title: 'Gantt schedule',
        description: 'Design → build → ship',
        category: 'other',
        tip: 'dateFormat YYYY-MM-DD keeps Pele and Mermaid Live aligned.',
        guideHref: '/building-for-the-web/mermaid-diagrams/#gantt-charts',
        guideLabel: 'Gantt charts',
        source: `gantt
    title Release plan
    dateFormat YYYY-MM-DD
    section Delivery
    Design :2026-01-01, 5d
    Build  :2026-01-06, 10d
    Ship   :2026-01-16, 2d
`,
    },
    {
        id: 'mindmap-basic',
        title: 'Mindmap outline',
        description: 'Product themes and channels',
        category: 'other',
        tip: 'Indent with two spaces per level under root((…)).',
        guideHref: '/building-for-the-web/mermaid-diagrams/#mind-maps',
        guideLabel: 'Mind maps',
        source: `mindmap
  root((Product))
    Users
      Builders
      Readers
    Channels
      Docs
      Playground
`,
    },
    {
        id: 'treeview-basic',
        title: 'Tree view folders',
        description: 'Docs tree with highlight and ## notes',
        category: 'other',
        tip: 'Trailing `/` marks a directory. Indentation is the hierarchy; `##` adds a note.',
        guideHref: '/building-for-the-web/mermaid-diagrams/#tree-views',
        guideLabel: 'Tree views',
        source: `treeView-beta
    docs/
        building-for-the-web/
            mermaid-diagrams.md ## syntax guide
            mermaid-architecture-blocks.md ## cookbook
        apps/
            mermaid-playground.md :::highlight ## live Pele editor
        config.yaml
`,
    },
    {
        id: 'agentflow-basic',
        title: 'Agent flow review',
        description: 'Review agent with input, task, tool, decision',
        category: 'other',
        tip: 'Use agentflow-beta. flow … end groups an agent; @{ shape: … } picks task/tool/input/decision.',
        guideHref: '/building-for-the-web/mermaid-diagrams/#agent-flows',
        guideLabel: 'Agent flows',
        source: `agentflow-beta TB
  flow reviewer["Review Agent"]
    changes["Gather changes"]@{ shape: input }
    analyse["Analyse diff"]@{ shape: task }
    lint["run_linter"]@{ shape: tool }
    ok["Clean?"]@{ shape: decision }

    changes --> analyse --> lint --> ok
  end
`,
    },
    {
        id: 'swimlane-basic',
        title: 'Swimlane support flow',
        description: 'Customer → Support → Engineering handoffs',
        category: 'other',
        tip: 'Use swimlane-beta LR. Top-level subgraph blocks are lanes; flowchart shapes and --> edges work inside.',
        guideHref: '/building-for-the-web/mermaid-diagrams/#swimlane-diagrams',
        guideLabel: 'Swimlane diagrams',
        source: `swimlane-beta LR
  subgraph Customer
    request[Request service]
    receive[Receive update]
  end

  subgraph Support
    triage[Triage request]
    answer[Send answer]
  end

  subgraph Engineering
    investigate[Investigate issue]
    fix[Prepare fix]
  end

  request --> triage
  triage -->|Known issue| answer
  triage -->|Needs code change| investigate
  investigate --> fix --> answer
  answer --> receive
`,
    },
    {
        id: 'cynefin-basic',
        title: 'Cynefin incident domains',
        description: 'Clear / complicated / complex / chaotic / confusion',
        category: 'other',
        tip: 'Use cynefin-beta. List domain names, then quote one item per indented line.',
        guideHref: '/building-for-the-web/mermaid-diagrams/#cynefin-diagrams',
        guideLabel: 'Cynefin diagrams',
        source: `cynefin-beta
  title Incident Response

  complex
    "Investigate root cause"
    "Run chaos experiment"

  complicated
    "Analyze performance data"
    "Expert review needed"

  clear
    "Restart service"
    "Apply known fix"

  chaotic
    "Page on-call immediately"

  confusion
    "Unknown failure mode"
`,
    },
    {
        id: 'railroad-basic',
        title: 'Railroad number grammar',
        description: 'Optional sign plus digits (EBNF)',
        category: 'other',
        tip: 'Prefer railroad-ebnf-beta for ISO EBNF. Rules end with ; — title is optional.',
        guideHref: '/building-for-the-web/mermaid-diagrams/#railroad-diagrams',
        guideLabel: 'Railroad diagrams',
        source: `railroad-ebnf-beta
title "Optional Sign"

sign = "+" | "-" ;
number = sign? digit+ ;
digit = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" ;
`,
    },
    {
        id: 'eventmodeling-basic',
        title: 'Event modeling cart flow',
        description: 'UI → command → event with data blocks',
        category: 'other',
        tip: 'Keyword is eventmodeling. tf/ui/cmd/evt are short forms; [[Name]] links a data block.',
        guideHref: '/building-for-the-web/mermaid-diagrams/#event-modeling',
        guideLabel: 'Event modeling',
        source: `eventmodeling

tf 01 ui CartUI
tf 02 cmd AddItem [[AddItem01]]
tf 03 evt ItemAdded [[ItemAdded]]

data AddItem01 {
  description: 'widget'
  price: 20.4
}

data ItemAdded {
  description: string
  price: number
}
`,
    },
]

export const GALLERY_ITEMS: GalleryItem[] = [
    ...SNIPPETS.filter((snippet) => !snippet.fragment).map((snippet) => {
        const meta = TIPS[snippet.id]
        return {
            ...snippet,
            tip: meta?.tip,
            guideHref: meta?.guideHref,
            guideLabel: meta?.guideLabel,
        }
    }),
    ...EXTRA_GALLERY,
]

export const GALLERY_CATEGORIES: Array<{
    id: SnippetCategory | 'all'
    label: string
}> = [
    {id: 'all', label: 'All'},
    {id: 'flowchart', label: 'Flowcharts'},
    {id: 'sequence', label: 'Sequences'},
    {id: 'architecture', label: 'Architecture'},
    {id: 'c4', label: 'C4'},
    {id: 'other', label: 'Other'},
]

export function galleryByCategory(
    category: SnippetCategory | 'all',
): GalleryItem[] {
    if (category === 'all') return GALLERY_ITEMS
    return GALLERY_ITEMS.filter((item) => item.category === category)
}

export function previewSource(source: string, maxLines = 6): string {
    const lines = source.trimEnd().split('\n')
    if (lines.length <= maxLines) return lines.join('\n')
    return `${lines.slice(0, maxLines).join('\n')}\n…`
}
