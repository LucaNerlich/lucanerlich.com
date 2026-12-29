/**
 * Curated gallery examples and insertable fragments drawn from the
 * architecture cookbook and diagrams guide, with tips and deep links.
 */

export type SnippetCategory =
    | 'flowchart'
    | 'sequence'
    | 'architecture'
    | 'c4'
    | 'other'

export type Snippet = {
    id: string
    title: string
    description: string
    category: SnippetCategory
    /** When true, insert appends instead of replacing the editor. */
    fragment?: boolean
    tip?: string
    guideHref?: string
    guideLabel?: string
    source: string
}

export type GalleryFilter = SnippetCategory | 'all' | 'fragments'

export const GALLERY_CATEGORIES: Array<{id: GalleryFilter; label: string}> = [
    {id: 'all', label: 'All'},
    {id: 'flowchart', label: 'Flowcharts'},
    {id: 'sequence', label: 'Sequences'},
    {id: 'architecture', label: 'Architecture'},
    {id: 'c4', label: 'C4'},
    {id: 'other', label: 'Other'},
    {id: 'fragments', label: 'Fragments'},
]

export const SNIPPETS: Snippet[] = [
    {
        id: 'flow-basic',
        title: 'Basic process',
        description: 'Start → validate → store',
        category: 'flowchart',
        tip: 'Use stadium shape for actors and diamonds for decisions.',
        guideHref: '/building-for-the-web/mermaid-diagrams/#flowcharts',
        guideLabel: 'Flowcharts guide',
        source: `flowchart TD
    Start([Start]) --> Input[/User enters data/]
    Input --> Validate{Is data valid?}
    Validate -->|Yes| Process[Process data]
    Validate -->|No| Error[Show error message]
    Error --> Input
    Process --> Store[(Save to database)]
    Store --> Done([End])
`,
    },
    {
        id: 'flow-request-path',
        title: 'Request path',
        description: 'User → CDN → LB → API → DB',
        category: 'flowchart',
        tip: 'Keep request paths left-to-right so hops read like a timeline.',
        guideHref: '/building-for-the-web/mermaid-architecture-blocks/',
        guideLabel: 'Architecture cookbook',
        source: `flowchart LR
    User([User]) --> CDN[CDN]
    CDN --> LB[Load balancer]
    LB --> API[API]
    API --> Svc[Service]
    Svc --> DB[(DB)]
`,
    },
    {
        id: 'flow-subgraphs',
        title: 'Groups and subgraphs',
        description: 'Clients, edge, platform boundaries',
        category: 'architecture',
        tip: 'Subgraphs are boundaries -- name them for the trust domain, not the tech.',
        guideHref:
            '/building-for-the-web/mermaid-architecture-blocks/#groups-and-subgraphs',
        guideLabel: 'Groups & subgraphs',
        source: `flowchart TB
    subgraph clients [Clients]
        Web[Web]
        Mobile[Mobile]
    end

    subgraph edge [Edge]
        CDN[CDN]
        LB[Load balancer]
    end

    subgraph platform [Platform]
        direction TB
        subgraph compute [Compute]
            API[API]
            Worker[Worker]
        end
        subgraph data [Data]
            DB[(Postgres)]
            Cache[(Redis)]
        end
    end

    Web --> CDN
    Mobile --> CDN
    CDN --> LB
    LB --> API
    API --> DB
    API --> Cache
    API --> Worker
`,
    },
    {
        id: 'flow-arrows',
        title: 'Arrow styles',
        description: 'Solid, dotted, thick, labeled',
        category: 'flowchart',
        source: `flowchart LR
    A[Service A] -->|gRPC| B[Service B]
    A -.->|metrics| C[Observability]
    A ==>|critical path| D[(Primary DB)]
`,
    },
    {
        id: 'flow-auth',
        title: 'Auth at the edge',
        description: 'Gateway validates tokens before the app',
        category: 'architecture',
        tip: 'Show the edge validating tokens before the app sees the request.',
        guideHref:
            '/building-for-the-web/mermaid-architecture-blocks/#auth-at-the-edge',
        guideLabel: 'Auth at the edge',
        source: `flowchart TB
    Client([Client]) -->|access token| GW[[API Gateway]]
    GW -->|introspect / JWT verify| Auth[Auth service]
    Auth --> IdP[(Identity store)]
    GW -->|authorized request| App[App]
    App --> DB[(App DB)]
`,
    },
    {
        id: 'flow-queues',
        title: 'Queues and workers',
        description: 'Publish / consume with a broker',
        category: 'architecture',
        tip: 'Dotted arrows work well for async consume paths.',
        guideHref:
            '/building-for-the-web/mermaid-architecture-blocks/#queues-and-workers',
        guideLabel: 'Queues & workers',
        source: `flowchart LR
    Producer[Producer] -->|publish| Q{{Message queue}}
    Q -.->|consume| WorkerA[Worker A]
    Q -.->|consume| WorkerB[Worker B]
    WorkerA --> DB[(DB)]
    WorkerB --> DB
`,
    },
    {
        id: 'flow-storage',
        title: 'Primary, replica, blob',
        description: 'Write primary, read replica, object store',
        category: 'architecture',
        source: `flowchart LR
    App[App]
    Primary[(Primary)]
    Replica[(Read replica)]
    Blob[/Object storage/]

    App -->|write| Primary
    App -->|read| Replica
    Primary -.->|replicate| Replica
    App -->|files| Blob
`,
    },
    {
        id: 'flow-layered',
        title: 'Presentation / app / data',
        description: 'Three-layer layout',
        category: 'architecture',
        source: `flowchart TB
    subgraph presentation [Presentation]
        UI[SPA]
        BFF[BFF]
    end
    subgraph application [Application]
        Orders[Orders]
        Billing[Billing]
    end
    subgraph persistence [Data]
        OrdersDB[(Orders DB)]
        BillingDB[(Billing DB)]
    end

    UI --> BFF
    BFF --> Orders
    BFF --> Billing
    Orders --> OrdersDB
    Billing --> BillingDB
`,
    },
    {
        id: 'arch-beta',
        title: 'architecture-beta icons',
        description: 'Cloud edge + data plane with Pele icons',
        category: 'architecture',
        tip: 'architecture-beta icons: cloud, database, disk, internet, server, blank. Other packs (fa:, logos:) need a custom Pele icons resolver.',
        guideHref:
            '/building-for-the-web/mermaid-architecture-blocks/#architecture-cloud-edge',
        guideLabel: 'Cloud edge and data plane',
        source: `architecture-beta
    group edge(cloud)[Cloud edge]
    group data(cloud)[Data plane]

    service dns(internet)[DNS] in edge
    service lb(server)[Load balancer] in edge
    service api(server)[API] in edge
    service db(database)[Postgres] in data
    service files(disk)[Object store] in data
    service user(internet)[User]

    user:R -- L:dns
    dns:R -- L:lb
    lb:R -- L:api
    api:B -- T:db
    api:R -- L:files
`,
    },
    {
        id: 'arch-beta-multi-group',
        title: 'Multi-group topology',
        description: 'Edge, app, and data groups with disk + DB',
        category: 'architecture',
        tip: 'Name each group for a trust or runtime boundary, then place services with `in`.',
        guideHref:
            '/building-for-the-web/mermaid-architecture-blocks/#architecture-multi-group',
        guideLabel: 'Multi-group topology',
        source: `architecture-beta
    group edge(cloud)[Edge]
    group app(cloud)[App]
    group data(cloud)[Data]

    service cdn(internet)[CDN] in edge
    service api(server)[API] in app
    service worker(server)[Worker] in app
    service db(database)[Postgres] in data
    service files(disk)[Object store] in data
    service user(internet)[User]

    user:R -- L:cdn
    cdn:R -- L:api
    api:B -- T:db
    api:R -- L:worker
    worker:B -- T:files
`,
    },
    {
        id: 'arch-beta-db-server',
        title: 'Database and server',
        description: 'Gateway, server, database, and disk fan-in',
        category: 'architecture',
        tip: 'Fan storage and database onto a server with T/B and L/R edges -- classic architecture-beta layout.',
        guideHref:
            '/building-for-the-web/mermaid-architecture-blocks/#architecture-db-server',
        guideLabel: 'Database and server',
        source: `architecture-beta
    group api(cloud)[API]

    service db(database)[Database] in api
    service disk1(disk)[Storage] in api
    service disk2(disk)[Cache disk] in api
    service server(server)[Server] in api
    service gateway(internet)[Gateway]

    db:L -- R:server
    disk1:T -- B:server
    disk2:T -- B:db
    server:T -- B:gateway
`,
    },
    {
        id: 'arch-beta-edge-sides',
        title: 'Edge sides L R T B',
        description: 'Hub with north, south, west, and east anchors',
        category: 'architecture',
        tip: 'Every edge needs a side: `id:SIDE -- SIDE:id` with L, R, T, or B.',
        guideHref:
            '/building-for-the-web/mermaid-architecture-blocks/#architecture-edge-sides',
        guideLabel: 'Edge sides',
        source: `architecture-beta
    service north(server)[North]
    service south(server)[South]
    service west(server)[West]
    service east(server)[East]
    service hub(server)[Hub]

    north:B -- T:hub
    south:T -- B:hub
    west:R -- L:hub
    east:L -- R:hub
`,
    },
    {
        id: 'arch-beta-blank',
        title: 'Blank icon hop',
        description: 'Generic blank service between client and server',
        category: 'architecture',
        tip: '`blank` is a real built-in icon -- use it for unlabeled hops or placeholders.',
        guideHref:
            '/building-for-the-web/mermaid-architecture-blocks/#architecture-blank-icon',
        guideLabel: 'Blank icon',
        source: `architecture-beta
    group box(cloud)[Boundary]

    service known(server)[Known service] in box
    service mystery(blank)[Internal hop] in box
    service outside(internet)[Client]

    outside:R -- L:mystery
    mystery:R -- L:known
`,
    },
    {
        id: 'arch-beta-nested',
        title: 'Nested groups',
        description: 'Public and private API groups inside a platform',
        category: 'architecture',
        tip: 'Nest groups with `in parentId`. Child groups often use `blank` so the outer cloud icon stays primary.',
        guideHref:
            '/building-for-the-web/mermaid-architecture-blocks/#architecture-nested-groups',
        guideLabel: 'Nested groups',
        source: `architecture-beta
    group platform(cloud)[Platform]
    group public_api(blank)[Public API] in platform
    group private_api(blank)[Private API] in platform

    service gateway(internet)[Gateway] in platform
    service web(server)[Web] in public_api
    service api(server)[API] in private_api
    service db(database)[Database] in private_api

    gateway:R -- L:web
    web:B -- T:api
    api:R -- L:db
`,
    },
    {
        id: 'arch-beta-three-tier',
        title: 'Three-tier icons',
        description: 'Browser → app server → Postgres',
        category: 'architecture',
        tip: 'Smallest useful icon stack: internet client, server app, database.',
        guideHref:
            '/building-for-the-web/mermaid-architecture-blocks/#architecture-three-tier',
        guideLabel: 'Three-tier with icons',
        source: `architecture-beta
    group web(cloud)[Web tier]

    service client(internet)[Browser]
    service app(server)[App server] in web
    service db(database)[Postgres] in web

    client:R -- L:app
    app:B -- T:db
`,
    },
    {
        id: 'arch-beta-cdn-origin',
        title: 'CDN and origin',
        description: 'CDN in front of origin with disk + DB',
        category: 'architecture',
        tip: 'Put CDN on `internet`, origin on `server`, then fan to `disk` and `database`.',
        guideHref:
            '/building-for-the-web/mermaid-architecture-blocks/#architecture-cdn-origin',
        guideLabel: 'CDN and origin',
        source: `architecture-beta
    group edge(cloud)[Edge]
    group origin(cloud)[Origin]

    service user(internet)[User]
    service cdn(internet)[CDN] in edge
    service app(server)[Origin] in origin
    service assets(disk)[Static assets] in origin
    service db(database)[Catalog DB] in origin

    user:R -- L:cdn
    cdn:R -- L:app
    app:B -- T:db
    app:R -- L:assets
`,
    },
    {
        id: 'arch-beta-cache-db',
        title: 'Cache in front of DB',
        description: 'API → disk cache → primary database',
        category: 'architecture',
        tip: 'Reuse `disk` as a cache glyph when you do not have a dedicated cache icon.',
        guideHref:
            '/building-for-the-web/mermaid-architecture-blocks/#architecture-cache-db',
        guideLabel: 'Cache in front of database',
        source: `architecture-beta
    group data(cloud)[Data]

    service api(server)[API]
    service cache(disk)[Cache] in data
    service db(database)[Primary DB] in data

    api:R -- L:cache
    cache:B -- T:db
`,
    },
    {
        id: 'arch-beta-dual-client',
        title: 'Dual-client API',
        description: 'Web and mobile into one API and DB',
        category: 'architecture',
        tip: 'Multiple `internet` clients can share one `server` without inventing extra icons.',
        guideHref:
            '/building-for-the-web/mermaid-architecture-blocks/#architecture-dual-client',
        guideLabel: 'Dual-client API',
        source: `architecture-beta
    group app(cloud)[App]

    service web(internet)[Web]
    service mobile(internet)[Mobile]
    service api(server)[API] in app
    service db(database)[Postgres] in app

    web:R -- L:api
    mobile:R -- L:api
    api:B -- T:db
`,
    },
    {
        id: 'arch-beta-icon-roster',
        title: 'Built-in icon roster',
        description: 'internet, server, database, disk, blank (+ cloud group)',
        category: 'architecture',
        tip: 'Group icon is `cloud`; services show internet, server, database, disk, and blank.',
        guideHref:
            '/building-for-the-web/mermaid-architecture-blocks/#architecture-icon-roster',
        guideLabel: 'Icon roster',
        source: `architecture-beta
    group demo(cloud)[Built-in icons]

    service net(internet)[internet] in demo
    service srv(server)[server] in demo
    service db(database)[database] in demo
    service store(disk)[disk] in demo
    service hop(blank)[blank] in demo

    net:R -- L:srv
    srv:R -- L:db
    db:R -- L:store
    store:R -- L:hop
`,
    },
    {
        id: 'seq-auth',
        title: 'Auth handshake',
        description: 'Client → gateway → auth → app',
        category: 'sequence',
        tip: 'Name participants once, then keep messages short.',
        guideHref: '/building-for-the-web/mermaid-diagrams/#sequence-diagrams',
        guideLabel: 'Sequence diagrams',
        source: `sequenceDiagram
    participant C as Client
    participant GW as Gateway
    participant A as Auth
    participant App as App

    C->>GW: Request + token
    GW->>A: Validate
    A-->>GW: Claims
    GW->>App: Forward
    App-->>GW: Response
    GW-->>C: Response
`,
    },
    {
        id: 'seq-order',
        title: 'Create order',
        description: 'Browser posts an order through API',
        category: 'sequence',
        tip: 'Reply arrows (-->>) make request/response pairs obvious.',
        guideHref: '/building-for-the-web/mermaid-diagrams/#sequence-diagrams',
        guideLabel: 'Sequence diagrams',
        source: `sequenceDiagram
    participant B as Browser
    participant API as API
    participant A as Auth
    participant O as Orders

    B->>API: POST /orders
    API->>A: Validate session
    A-->>API: OK
    API->>O: Create order
    O-->>API: orderId
    API-->>B: 201 Created
`,
    },
    {
        id: 'c4-context',
        title: 'C4 context',
        description: 'Person, system, external systems',
        category: 'c4',
        tip: 'C4 context stays at people and systems -- defer containers.',
        guideHref: '/building-for-the-web/mermaid-diagrams/#c4-diagrams',
        guideLabel: 'C4 diagrams',
        source: `C4Context
    title Online shop context
    Person(customer, "Customer", "Browses and buys")
    System(shop, "Shop", "Catalog, cart, checkout")
    System_Ext(payments, "Payments", "Card processor")
    System_Ext(email, "Email", "Transactional mail")
    Rel(customer, shop, "Uses", "HTTPS")
    Rel(shop, payments, "Charges", "HTTPS")
    Rel(shop, email, "Sends receipts", "API")
`,
    },
    {
        id: 'c4-containers',
        title: 'C4 containers',
        description: 'Web, API, DB, queue inside a boundary',
        category: 'c4',
        tip: 'One System_Boundary keeps the shop internals readable.',
        guideHref: '/building-for-the-web/mermaid-diagrams/#c4-diagrams',
        guideLabel: 'C4 diagrams',
        source: `C4Container
    title Shop containers
    Person(customer, "Customer", "Uses the shop")
    System_Boundary(shop, "Shop") {
        Container(web, "Web app", "React", "Browser UI")
        Container(api, "API", "Node", "REST / JSON")
        ContainerDb(db, "Database", "Postgres", "Orders and catalog")
        ContainerQueue(q, "Queue", "Broker", "Async jobs")
    }
    System_Ext(pay, "Payments", "External")
    Rel(customer, web, "Uses", "HTTPS")
    Rel(web, api, "Calls", "HTTPS")
    Rel(api, db, "Reads/Writes")
    Rel(api, q, "Enqueues")
    Rel(api, pay, "Charges")
`,
    },
    {
        id: 'state-simple',
        title: 'State machine',
        description: 'Draft → published lifecycle',
        category: 'other',
        tip: 'Always connect [*] for start and end so the lifecycle is closed.',
        guideHref: '/building-for-the-web/mermaid-diagrams/#state-diagrams',
        guideLabel: 'State diagrams',
        source: `stateDiagram-v2
    [*] --> Draft
    Draft --> InReview: submit
    InReview --> Draft: request changes
    InReview --> Published: approve
    Published --> [*]
`,
    },
    {
        id: 'er-simple',
        title: 'Entity relationship',
        description: 'User owns many posts',
        category: 'other',
        tip: 'Cardinality tokens encode 1:1 / 1:N without prose.',
        guideHref:
            '/building-for-the-web/mermaid-diagrams/#entity-relationship-diagrams',
        guideLabel: 'ER diagrams',
        source: `erDiagram
    USER ||--o{ POST : writes
    USER {
        string id
        string name
    }
    POST {
        string id
        string title
        date created
    }
`,
    },
    {
        id: 'frag-node-shapes',
        title: 'Node shape cheatsheet',
        description: 'Common flowchart shapes (appendable)',
        category: 'flowchart',
        fragment: true,
        source: `    user([User])
    spa[Web app]
    api[[API]]
    svc(Service)
    db[(Database)]
    queue{{Queue}}
    decision{Route?}
    store[/Object store/]
`,
    },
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

export const GALLERY_ITEMS = SNIPPETS.filter((snippet) => !snippet.fragment)

export function galleryByCategory(category: GalleryFilter): Snippet[] {
    if (category === 'all') return GALLERY_ITEMS
    if (category === 'fragments') return SNIPPETS.filter((snippet) => snippet.fragment)
    return GALLERY_ITEMS.filter((item) => item.category === category)
}

export function previewSource(source: string, maxLines = 6): string {
    const lines = source.trimEnd().split('\n')
    if (lines.length <= maxLines) return lines.join('\n')
    return `${lines.slice(0, maxLines).join('\n')}\n…`
}
