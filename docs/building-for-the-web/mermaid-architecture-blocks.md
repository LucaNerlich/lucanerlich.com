---
title: "Mermaid Architecture Cookbook"
description: "Copy-paste Mermaid building blocks for architecture diagrams: nodes, groups, arrows, layers, C4 shapes, queues, auth, and data vs control flow."
order: 9
---

# Mermaid Architecture Cookbook

Reusable Mermaid snippets for system and architecture diagrams. Each block is a labeled piece you can
paste into a larger picture. Syntax and Pele build rules live in the
[Mermaid Diagrams Guide](/building-for-the-web/mermaid-diagrams/). Draft in the
[live editor](https://mermaid.live/), [pele.run/playground](https://pele.run/playground), or this
site's [Mermaid playground](/apps/mermaid-playground/), then paste here and run `pnpm build`.

> [!tip]
> Prefer several small diagrams over one dense canvas. Short labels, one idea per diagram, and
> meaning in the text -- not only in color -- stay readable in light and dark mode.

## Pick a diagram type

| You need... | Prefer | Why |
|-------------|--------|-----|
| Boxes, layers, and how parts connect | `flowchart` | Fastest to assemble; subgraphs = boundaries |
| Request/response over time | `sequenceDiagram` | Lifelines show order and sync vs async |
| People, systems, and trust boundaries | `C4Context` / `C4Container` | Named roles (`Person`, `System`, `Rel`) |
| Services with built-in icons | `architecture-beta` | `cloud`, `database`, `server`, `internet`, … |

Flowcharts carry most architecture sketches. Reach for sequence when timing matters, C4 when you
want standard roles, and `architecture-beta` when the icon set fits.

---

## Boxes and nodes

Common shapes for architecture. Quote labels that contain `()`, `[]`, `{}`, or `|`.

```mermaid
flowchart LR
    user([User])
    spa[Web app]
    api[[API]]
    svc(Service)
    db[(Database)]
    queue{{Queue}}
    decision{Route?}
    store[/Object store/]
```

| Shape | Syntax | Typical use |
|-------|--------|-------------|
| Stadium | `id([Label])` | Actor / user |
| Rectangle | `id[Label]` | App, service, process |
| Subroutine | `id[[Label]]` | API / gateway |
| Rounded | `id(Label)` | Internal component |
| Cylinder | `id[(Label)]` | Database |
| Hexagon | `id{{Label}}` | Queue / broker |
| Diamond | `id{Label}` | Decision / branch |
| Parallelogram | `id[/Label/]` | Input, output, blob store |

---

## Groups and subgraphs

`subgraph id [Title]` draws a boundary. Nested groups show VPC, cluster, or trust zone. Never use
`end` as a node id -- it closes the group.

```mermaid
flowchart TB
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
```

### Direction inside a group

Outer chart stays `TB`; a subgraph can flip to `LR` for a horizontal lane.

```mermaid
flowchart TB
    subgraph ingress [Ingress]
        direction LR
        GW[Gateway] --> Auth[Auth]
    end
    subgraph core [Core]
        direction LR
        App[App] --> DB[(DB)]
    end
    Auth --> App
```

---

## Arrows and relationships

Use solid arrows for the primary path. Dotted for optional, async, or weak coupling. Thick for the
critical path. Label edges when the protocol or intent is not obvious.

```mermaid
flowchart LR
    A[Service A] -->|gRPC| B[Service B]
    A -.->|metrics| C[Observability]
    A ==>|critical path| D[(Primary DB)]
    A --o|health| E[Probe]
    A --x|blocked| F[Deprecated API]
```

| Syntax | Read as |
|--------|---------|
| `-->` | Calls / sends to |
| `-.->` | Async, optional, or telemetry |
| `==>` | Emphasized / critical |
| `---` | Association, no direction |
| `-->\|label\|` | Named relationship |

---

## Data flow vs control flow

Keep one diagram for data movement and another for control when both would clutter the same canvas.
Same nodes, different edge style and labels.

**Data flow** -- payloads and persistence:

```mermaid
flowchart LR
    Client[Client] -->|JSON body| API[API]
    API -->|rows| DB[(DB)]
    API -->|events| Q{{Queue}}
    Q -->|consume| Worker[Worker]
    Worker -->|write| Store[(Warehouse)]
```

**Control flow** -- auth, routing, orchestration:

```mermaid
flowchart LR
    Client[Client] -->|Bearer token| GW[Gateway]
    GW -->|validate| Auth[Auth]
    Auth -.->|allow/deny| GW
    GW -->|route| API[API]
    API -->|ack| Client
```

---

## Layered layouts

Top-to-bottom layers read as presentation → application → data. Left-to-right reads as request path.

### Presentation / application / data

```mermaid
flowchart TB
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
```

### Request path left to right

```mermaid
flowchart LR
    User([User]) --> CDN[CDN]
    CDN --> LB[Load balancer]
    LB --> API[API]
    API --> Svc[Service]
    Svc --> DB[(DB)]
```

---

## Users, APIs, and load balancers

```mermaid
flowchart LR
    User([User])
    Admin([Admin])
    LB[[Load balancer]]
    API[[Public API]]
    AdminAPI[[Admin API]]
    App[Application]

    User --> LB
    Admin --> AdminAPI
    LB --> API
    API --> App
    AdminAPI --> App
```

---

## Auth

Token check on the edge, identity store behind the auth service.

```mermaid
flowchart TB
    Client([Client]) -->|access token| GW[[API Gateway]]
    GW -->|introspect / JWT verify| Auth[Auth service]
    Auth --> IdP[(Identity store)]
    GW -->|authorized request| App[App]
    App --> DB[(App DB)]
```

Sequence when the handshake order matters:

```mermaid
sequenceDiagram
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
```

---

## Databases and storage

Cylinder for databases. Parallelogram or disk label for object/blob stores. Separate read replicas
when the topology matters.

```mermaid
flowchart LR
    App[App]
    Primary[(Primary)]
    Replica[(Read replica)]
    Blob[/Object storage/]

    App -->|write| Primary
    App -->|read| Replica
    Primary -.->|replicate| Replica
    App -->|files| Blob
```

---

## Queues and messaging

Hexagon for brokers. Dotted edges for publish/subscribe; solid for the producing call.

```mermaid
flowchart LR
    Producer[Producer] -->|publish| Q{{Message queue}}
    Q -.->|consume| WorkerA[Worker A]
    Q -.->|consume| WorkerB[Worker B]
    WorkerA --> DB[(DB)]
    WorkerB --> DB
```

---

## Cloud and service icons

`architecture-beta` ships icons: `cloud`, `database`, `disk`, `internet`, `server`, `blank`. Sides
are `L`, `R`, `T`, `B`. Same starters live in the
[Mermaid playground](/apps/mermaid-playground/) gallery and the
[Architecture Diagrams](/building-for-the-web/mermaid-diagrams/#architecture-diagrams) guide.

### Cloud edge and data plane {#architecture-cloud-edge}

Two groups, one edge path, and every built-in icon except `blank`:

```mermaid
architecture-beta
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
```

### Three-tier with icons {#architecture-three-tier}

Classic client → app → data using only `internet`, `server`, and `database`:

```mermaid
architecture-beta
    group web(cloud)[Web tier]

    service client(internet)[Browser]
    service app(server)[App server] in web
    service db(database)[Postgres] in web

    client:R -- L:app
    app:B -- T:db
```

### CDN and origin {#architecture-cdn-origin}

Edge cache in front of origin, with static assets on disk and state in a database:

```mermaid
architecture-beta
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
```

### Cache in front of database {#architecture-cache-db}

Use `disk` for a cache tier and `database` for durable storage:

```mermaid
architecture-beta
    group data(cloud)[Data]

    service api(server)[API]
    service cache(disk)[Cache] in data
    service db(database)[Primary DB] in data

    api:R -- L:cache
    cache:B -- T:db
```

### Dual-client API {#architecture-dual-client}

Two `internet` clients sharing one API and one database:

```mermaid
architecture-beta
    group app(cloud)[App]

    service web(internet)[Web]
    service mobile(internet)[Mobile]
    service api(server)[API] in app
    service db(database)[Postgres] in app

    web:R -- L:api
    mobile:R -- L:api
    api:B -- T:db
```

### Multi-group topology {#architecture-multi-group}

Name each group for a trust or runtime boundary, then place services with `in`:

```mermaid
architecture-beta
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
```

### Database and server {#architecture-db-server}

Fan storage and database onto a server -- the classic architecture-beta layout:

```mermaid
architecture-beta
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
```

### Edge sides {#architecture-edge-sides}

Every edge needs a side: `id:SIDE -- SIDE:id` with `L`, `R`, `T`, or `B`:

```mermaid
architecture-beta
    service north(server)[North]
    service south(server)[South]
    service west(server)[West]
    service east(server)[East]
    service hub(server)[Hub]

    north:B -- T:hub
    south:T -- B:hub
    west:R -- L:hub
    east:L -- R:hub
```

### Blank icon {#architecture-blank-icon}

`blank` is a real built-in icon -- use it for unlabeled hops or placeholders:

```mermaid
architecture-beta
    group box(cloud)[Boundary]

    service known(server)[Known service] in box
    service mystery(blank)[Internal hop] in box
    service outside(internet)[Client]

    outside:R -- L:mystery
    mystery:R -- L:known
```

### Nested groups {#architecture-nested-groups}

Nest groups with `in parentId`. Child groups often use `blank` so the outer cloud icon stays
primary:

```mermaid
architecture-beta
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
```

### Icon roster {#architecture-icon-roster}

One service per built-in icon so you can see the full set Pele draws without custom packs:

```mermaid
architecture-beta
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
```

When you stay on flowcharts, encode the role in the **label** instead of inventing icons Pele does
not draw.

```mermaid
flowchart LR
    User([User]) --> CDN[CDN / CloudFront]
    CDN --> API[[API Gateway]]
    API --> Lambda[Function / Lambda]
    Lambda --> RDS[(RDS)]
    Lambda --> S3[/S3/]
```

---

## C4-ish shapes

C4 keywords name people, systems, and relationships. Start with context, then zoom to containers.

### Context

```mermaid
C4Context
    title Online shop context
    Person(customer, "Customer", "Browses and buys")
    System(shop, "Shop", "Catalog, cart, checkout")
    System_Ext(payments, "Payments", "Card processor")
    System_Ext(email, "Email", "Transactional mail")
    Rel(customer, shop, "Uses", "HTTPS")
    Rel(shop, payments, "Charges", "HTTPS")
    Rel(shop, email, "Sends receipts", "API")
```

### Containers

```mermaid
C4Container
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
```

Ids stay ASCII without spaces. Put spaces only inside quoted labels.

---

## Sequence vs flowchart vs C4

| Situation | Choose |
|-----------|--------|
| "What talks to what?" | Flowchart or C4 |
| "In what order, with what replies?" | Sequence |
| "Who owns the boundary?" | C4 |
| "Need icons for cloud/db/server fast?" | `architecture-beta` |
| Mixing all three on one page | Split: context (C4) + path (flowchart) + handshake (sequence) |

Same story, three cuts:

**Structure (flowchart):**

```mermaid
flowchart LR
    Browser[Browser] --> API[API]
    API --> Auth[Auth]
    API --> Orders[Orders]
    Orders --> DB[(DB)]
```

**Interaction (sequence):**

```mermaid
sequenceDiagram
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
```

**Context (C4):**

```mermaid
C4Context
    title Order placement
    Person(buyer, "Buyer", "Places orders")
    System(shop, "Shop API", "Accepts orders")
    System_Ext(idp, "IdP", "Sessions")
    Rel(buyer, shop, "Places order")
    Rel(shop, idp, "Validates session")
```

---

## Assembled starter: small web platform

Paste and rename. Subgraphs are the seams to split later.

```mermaid
flowchart TB
    subgraph clients [Clients]
        Web([Web user])
        Mobile([Mobile user])
    end

    subgraph edge [Edge]
        CDN[CDN]
        LB[[Load balancer]]
        GW[[API gateway]]
    end

    subgraph services [Services]
        Auth[Auth]
        Catalog[Catalog]
        Checkout[Checkout]
        Worker[Async worker]
    end

    subgraph messaging [Messaging]
        Q{{Queue}}
    end

    subgraph data [Data]
        DB[(Postgres)]
        Cache[(Redis)]
        Files[/Object store/]
    end

    Web --> CDN
    Mobile --> CDN
    CDN --> LB
    LB --> GW
    GW --> Auth
    GW --> Catalog
    GW --> Checkout
    Catalog --> Cache
    Catalog --> DB
    Checkout --> DB
    Checkout -->|enqueue| Q
    Q -.-> Worker
    Worker --> DB
    Worker --> Files
```

---

## Styling that stays readable

Pele colors follow the site theme. Literal `classDef` fills do **not** flip with light/dark -- avoid
relying on them for meaning.

Do:

- Put the role in the **label** (`Auth`, `Primary DB`, `Queue`)
- Use edge **labels** for protocol (`HTTPS`, `gRPC`, `events`)
- Prefer fewer nodes; link to a detail diagram instead of packing more boxes
- Check both color modes after paste

Avoid:

- `%%{init}%%` theme overrides -- ignored for colors on this site
- Color as the only signal (red = error, green = ok)
- Huge labels; move detail into the caption or surrounding prose
- HTML in labels; Pele keeps plain SVG text (line breaks, bold, italic only)

Light touch with classes is fine when stroke/fill are theme-neutral and the label still carries the
meaning:

```mermaid
flowchart LR
    classDef external stroke-dasharray: 5 5

    User([User])
    Ext[Partner API]:::external
    App[Our app]

    User --> App
    App --> Ext
```

---

## Quick checklist

1. One idea per diagram; split layers or flows when labels collide.
2. Meaningful ids (`apiGateway`, not `A2`); never id a node `end`.
3. Quote labels with shape characters: `A["run(main)"]`.
4. ASCII edges only: `-->`, not `→`.
5. Prefer theme colors over hard-coded `classDef` fills.
6. Run `pnpm build` -- a fence that does not parse becomes a `.mermaid-error` block (build warning),
   not SVG.

Full syntax reference, mistakes table, and Pele details:
[Mermaid Diagrams Guide](/building-for-the-web/mermaid-diagrams/).
