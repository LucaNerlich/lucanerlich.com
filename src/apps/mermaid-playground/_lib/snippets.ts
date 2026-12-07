/**
 * Insertable Mermaid fragments drawn from the architecture cookbook and
 * diagrams guide. Each snippet is a complete, Pele-renderable diagram.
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
    source: string
}

export const SNIPPET_CATEGORIES: Array<{id: SnippetCategory; label: string}> = [
    {id: 'flowchart', label: 'Flowcharts'},
    {id: 'sequence', label: 'Sequences'},
    {id: 'architecture', label: 'Architecture'},
    {id: 'c4', label: 'C4'},
    {id: 'other', label: 'Other'},
]

export const SNIPPETS: Snippet[] = [
    {
        id: 'flow-basic',
        title: 'Basic process',
        description: 'Start → validate → store',
        category: 'flowchart',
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
]

export function snippetsByCategory(category: SnippetCategory): Snippet[] {
    return SNIPPETS.filter((snippet) => snippet.category === category)
}
