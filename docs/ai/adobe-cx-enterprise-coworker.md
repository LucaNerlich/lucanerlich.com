---
title: Adobe CX Enterprise Coworker
description: Official naming, modules, CX Enterprise harness architecture, and Mermaid diagrams for how Adobe's agentic CX coworker connects AEM, Journey Optimizer, Real-Time CDP, and open MCP tools.
order: 36
---

# Adobe CX Enterprise Coworker

**Adobe CX Enterprise Coworker** (often shortened to *Coworker* or *CX Coworker*) is Adobe's
agentic teammate for customer experience and marketing work. You describe a goal in natural
language; Coworker plans multi-step work, executes it across licensed Adobe CX Enterprise apps and
connected systems, validates results, and returns finished work for human approval.

Adobe announced product general availability in June 2026. **Chat** is generally available;
**Campaigns** ships as an AI-first module with regional launch limits; **Projects** is in limited
availability. It is the evolution of **AI Assistant** plus **Adobe Experience Platform Agent
Orchestrator**: product knowledge and insights still work, but Coworker can *complete* workflows
rather than only answer questions.

Licensing differs from the older Agent Orchestrator path. Coworker Chat and Campaigns are
**AI-first** applications: agentic features are included in the Coworker application license and do
**not** require an Experience Platform Agent Orchestrator license. Usage still draws **AI Credits**
per Adobe's consumption docs. Chat access also requires licenses for the underlying CX Enterprise
products it acts in.

> [!note]
> Product naming and capability lists change as Adobe expands connectors. Treat diagrams here as a
> map of the public architecture Adobe documents today -- check
> [Experience League Coworker Chat](https://experienceleague.adobe.com/en/docs/coworker/content/chat/overview)
> and the
> [product page](https://business.adobe.com/products/cx-enterprise-coworker.html) for the live inventory.

## Product surface

| Module | Role | Status (public docs) |
|--------|------|----------------------|
| **Coworker Chat** | Conversational plan → execute → validate → approve loop | Generally available |
| **Coworker Campaigns** | Goal / brief → on-brand campaign plan, assets, journey map | AI-first module; live launch currently limited to North American regions |
| **Coworker Projects** | Multi-team, multi-timeline coordination with autonomy checkpoints | Limited availability (Experience League; marketing may still say "coming soon") |

Compatible CX Enterprise applications called out for Chat include Real-Time CDP (B2C; B2B coming
soon), Journey Optimizer (B2C / B2B), Adobe Campaign v8, Customer Journey Analytics, Content
Analytics, Marketing Campaign Analytics, Adobe Analytics, Adobe Target, **AEM**, Workfront, Marketo
Engage, and Marketo Optimizer.

```mermaid
architecture-beta
    group surfaces(cloud)[Coworker modules]
    group runtime(cloud)[Orchestration]

    service user(internet)[Practitioner]
    service chat(server)[Chat] in surfaces
    service campaigns(server)[Campaigns] in surfaces
    service projects(server)[Projects] in surfaces
    service harness(server)[CX harness] in runtime
    service audit(database)[Audit trail] in runtime

    user:R -- L:chat
    user:R -- L:campaigns
    user:R -- L:projects
    chat:B -- T:harness
    campaigns:B -- T:harness
    projects:B -- T:harness
    harness:R -- L:audit
```

Chat is the day-to-day surface most practitioners open from Unified Shell, CX Enterprise Home, or
in-product "Ask Coworker" entry points. Campaigns and Projects share the same harness and governance
model; Projects emphasizes long-running multi-stakeholder threads.

## CX Enterprise harness

The orchestration layer behind Coworker is the **CX Enterprise harness** -- Adobe's evolution of
Experience Platform **Agent Orchestrator**. Each agent loop is grounded in skill files, business
context, memory, and live tools (via **MCP**). The harness retries until work is completed (not just
attempted), can split parallel workstreams, and reunites results before surfacing them for review.

Adobe positions specialized agents (Audience, Journey, Brand Experience, Data Insights, and others)
as *complementary*: they encode domain blueprints; Coworker acts as the team captain that sequences
skills across tools and marketers. Open standards called out publicly include **Model Context
Protocol (MCP)** and **Agent-to-Agent (A2A)** (A2A appears mainly in Adobe News / marketing
announcements; Experience League product docs emphasize MCP and the harness).

This **CX Enterprise harness** is Adobe's product orchestration layer -- not the same topic as the
coding-agent [AI Agent Harnesses](./agent-harnesses.md) page on this site.

```mermaid
architecture-beta
    group loop(cloud)[Harness loop]
    group store(cloud)[Grounding]

    service goal(internet)[Natural language goal]
    service llm(server)[LLM reasoning] in loop
    service skills(disk)[Skill files] in store
    service memory(disk)[Enterprise memory] in store
    service tools(server)[MCP tool calls] in loop
    service gov(server)[Governance gate] in loop
    service data(database)[Product data] in store

    goal:R -- L:llm
    llm:B -- T:skills
    llm:B -- T:memory
    llm:R -- L:gov
    gov:R -- L:tools
    tools:B -- T:data
    tools:T -- B:llm
```

### Extensibility: plugins, skills, MCP

Customizations in Coworker Chat are peer surfaces (not a chain): **Skills**, **Integrations**
(MCP servers), **Marketplaces**, **Plugins**, and **Memory**.

| Concept | What it is |
|---------|------------|
| **Skill** | Reusable task playbook Coworker loads when relevant, or you invoke with `/` |
| **Integration** | MCP server connection to Adobe or third-party tools (SSE or HTTP; optional auth) |
| **Plugin** | Installable package that *bundles* skills + MCP servers for a business function |
| **Marketplace** | Catalog where plugins are discovered per org enablement |

Per Experience League, Integrations (MCP) are the governed connectors into Adobe solutions such as
Journey Optimizer, Real-Time CDP, Workfront, Target, Campaign v8, and AEM. Skills are the playbooks
that use those tools; a Plugin is only a packaging unit for install/remove -- Skills and Integrations
also appear as their own Customizations tabs without going through a Plugin. Installing a plugin does
**not** bypass product permissions: Coworker still only performs actions the signed-in user is already
authorized to take.

```mermaid
architecture-beta
    group customize(cloud)[Customizations]
    group solutions(cloud)[Via Integrations MCP]

    service chat(internet)[Coworker Chat]
    service skill(disk)[Skills] in customize
    service integ(server)[Integrations] in customize
    service plugin(server)[Plugin] in customize
    service ajo(server)[Journey Optimizer] in solutions
    service rtdcp(database)[Real-Time CDP] in solutions
    service workfront(server)[Workfront] in solutions

    chat:B -- T:skill
    chat:B -- T:integ
    chat:B -- T:plugin
    integ:B -- T:ajo
    integ:B -- T:rtdcp
    integ:B -- T:workfront
```

The diagram keeps three example solutions under Integrations so Pele can fan them as parallel
siblings. Target, AEM, Campaign v8, and others use the same Integrations path -- they are not a
product-to-product chain.

## Governance and human checkpoints

Governance is first-class: Coworker inherits Adobe roles, data / consent policies, and approval
workflows, then checks actions before they run. Teams configure approval gates and autonomy levels;
an audit trail records actions, policy decisions, and human approvals. This matches the
[human-in-the-loop](./human-in-the-loop.md) pattern: the agent proposes and executes within bounds;
people approve high-impact steps.

```mermaid
architecture-beta
    group control(cloud)[Control plane]

    service agent(server)[Coworker action]
    service policy(disk)[Roles policies] in control
    service gate(server)[Approval gate] in control
    service human(internet)[Stakeholder]
    service log(database)[Audit trail] in control

    agent:R -- L:policy
    policy:R -- L:gate
    gate:T -- B:human
    gate:B -- T:log
    human:B -- T:log
```

## AEM integration

In **AEM as a Cloud Service**, Coworker Chat collaborates with AEM agentic capabilities so authors
query, analyze, and act with natural language instead of hopping UIs. Public AEM docs highlight
skills around brand experience / modernization / production, content create and update (including
Figma → visual content fragments), forms, development support, onboarding, Content Advisor discovery
/ optimization, and brand governance.

Access patterns include the **Ask Coworker** icon (right rail), Coworker from CX Enterprise Home,
and the Apps menu. Typical AEM prompts Adobe documents: generate channel-ready assets, check brand
compliance, author or update Sites pages, onboard Assets, and accelerate experimentation with
**Adobe Target** on AEM-hosted sites (Target is a separate CX app, not part of AEMaaCS).

```mermaid
architecture-beta
    group aemcs(cloud)[AEM as a Cloud Service]
    group coworker(cloud)[Coworker]

    service author(internet)[Author]
    service rail(server)[Ask Coworker] in coworker
    service harness(server)[CX harness] in coworker
    service sites(server)[Sites] in aemcs
    service assets(disk)[Assets] in aemcs
    service target(server)[Adobe Target]

    author:R -- L:rail
    rail:R -- L:harness
    harness:B -- T:sites
    harness:B -- T:assets
    harness:R -- L:target
```

For Sling / JCR / publish topology (orthogonal to Coworker), see [AEM Architecture](../aem/architecture.md).

## Journey Optimizer and data apps

**Adobe Journey Optimizer** exposes Coworker journey skills for creation, analysis, and related
flows. Capabilities differ slightly between B2C Journey Optimizer and Journey Optimizer B2B Edition:

- **Journey Create (B2C):** describe a journey in natural language (or upload a flowchart image);
  search existing audiences and, with Manage Segments, create new audiences; walk through
  event-triggered, audience-targeted, business-event, audience-qualification, and conditional flows.
- **Journey Create (B2B):** turn a brief into a validated account or person journey graph; resolve a
  *named* audience to its Experience Platform audience ID; preview the graph; create a **draft only
  after explicit approval**. B2B creation does not discover audiences, author message copy, or
  publish.
- **Journey Analyze (B2C):** audience overlap, schedule collisions, fallout, broken configurations,
  and related hygiene / health checks.
- **B2B observability:** natural-language questions about account / person progression, split-path
  counts, lifecycle timing, and related sync health -- without writing to live journeys.

Audience evaluation and creation for journeys typically land in **Real-Time CDP** via Coworker Chat
audience workflows (search, size estimate, natural-language audience creation with phased approval,
publish / save with naming and governance). Cross-app workflows are the point: one Chat thread can
touch CDP audiences, AJO journeys, AEM content, and Target experiments without the practitioner
stitching UIs by hand.

```mermaid
architecture-beta
    group cx(cloud)[CX data and journeys]

    service chat(internet)[Coworker Chat]
    service harness(server)[CX harness]
    service ajo(server)[Journey Optimizer] in cx
    service cdp(database)[Real-Time CDP] in cx
    service cja(server)[CJA insights] in cx

    chat:R -- L:harness
    harness:B -- T:ajo
    harness:B -- T:cdp
    harness:R -- L:cja
    ajo:L -- R:cdp
```

### Coworker ↔ Journey Optimizer flows

How practitioners use Coworker with AJO, based on Experience League journey and audience docs:

1. Open **Coworker Chat** and describe the journey goal (text brief, or B2C flowchart image).
2. Coworker uses journey skills to shape the graph; for B2C it can search or create audiences (with
   the right segment permissions); for B2B it resolves a named audience ID.
3. Review the proposed journey. B2B requires **explicit preview approval** before a draft is written;
   B2C docs emphasize conversational creation and configuration without the same crisp
   approve-before-draft contract in the overview.
4. Draft lands in Journey Optimizer (still unpublished). Follow-up skills configure nodes (B2B rules
   skill), generate channel content where available, or run Analyze / observability checks.
5. Audience inventory work (search, evaluate size, create from natural language, publish) runs
   through Real-Time CDP skills in the same Chat surface, then feeds AJO targeting.

```mermaid
architecture-beta
    group coworker(cloud)[Coworker Chat]
    group ajo(cloud)[Journey Optimizer]
    group cdp(cloud)[Real-Time CDP]

    service marketer(internet)[Marketer brief]
    service chat(server)[Coworker Chat] in coworker
    service analyze(server)[Journey Analyze] in coworker
    service create(server)[Journey Create] in coworker
    service audiences(database)[Audience skills] in cdp
    service live(server)[Live journeys] in ajo
    service draft(disk)[Draft journey] in ajo

    marketer:R -- L:chat
    chat:B -- T:analyze
    chat:B -- T:create
    create:R -- L:audiences
    analyze:B -- T:live
    create:B -- T:draft
    audiences:B -- T:draft
```

## Open access: Coworker gateway

Coworker is headless-friendly: Adobe documents a **Coworker gateway** so teams can reach Coworker
from external AI platforms over MCP (and related platform connectors). Supported surfaces include
Microsoft 365 Copilot, ChatGPT, Claude, Gemini Enterprise, AWS Quick, IBM watsonx Orchestrate, and
Databricks. Prebuilt connections such as Jira, Slack, and SharePoint are called out on the product
page.

Coworker in those AI platforms returns **read-only marketing insights**. It inherits the signed-in
Adobe identity's permissions, does **not** modify customer data, and does **not** support all
capabilities available in the Coworker Chat interface. Treat gateway access as a subset of Chat --
not capability parity.

```mermaid
architecture-beta
    group external(cloud)[External AI]
    group adobe(cloud)[Adobe CX]

    service copilot(internet)[M365 Copilot] in external
    service claude(internet)[Claude] in external
    service chatgpt(internet)[ChatGPT] in external
    service gateway(server)[Coworker gateway] in adobe
    service harness(server)[CX harness] in adobe
    service apps(server)[CX Enterprise apps] in adobe

    copilot:R -- L:gateway
    claude:R -- L:gateway
    chatgpt:R -- L:gateway
    gateway:R -- L:harness
    harness:B -- T:apps
```

## How this maps to agent patterns on this site

| Coworker concept | Pattern elsewhere on this site |
|------------------|--------------------------------|
| Harness + skill loop | [AI Agents](./agents.md), [Agent Skills](./skills.md) |
| MCP servers / gateway | [MCP & A2A in Production](./mcp-and-a2a-in-production.md) |
| Approval gates | [Human-in-the-Loop](./human-in-the-loop.md) |
| Chat vs Campaigns vs Projects | [AI in Products](./ai-in-products.md) interaction models |

Diagrams on this page use Mermaid `architecture-beta` **icons mode** with Pele's built-in icons
(`cloud`, `database`, `disk`, `internet`, `server` -- prefer these over `blank`). See the
[Architecture Cookbook](../building-for-the-web/mermaid-architecture-blocks.md#cloud-and-service-icons)
and the [Mermaid playground](/apps/mermaid-playground/).

## Sources

Public Adobe material used for this page (retrieved December 2026):

- [Coworker Chat overview (Experience League)](https://experienceleague.adobe.com/en/docs/coworker/content/chat/overview)
- [CX Enterprise Coworker product page](https://business.adobe.com/products/cx-enterprise-coworker.html)
- [GA announcement (Adobe News)](https://news.adobe.com/news/2026/06/adobe-announces-general-availability-of-cx-enterprise-coworker)
- [Agentic capabilities in AEM](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/ai-in-aem/agentic-capabilities/overview)
- [Coworker and AEM (Experience League Learn)](https://experienceleague.adobe.com/en/docs/experience-manager-learn/cloud-service/coworker/aem-in-coworker)
- [Agentic AI in CX Enterprise](https://experienceleague.adobe.com/en/docs/cx-enterprise-ai/experience-cloud-ai/overview/agentic-ai)
- [Coworker for journeys (Journey Optimizer)](https://experienceleague.adobe.com/en/docs/journey-optimizer/using/orchestrate-journeys/journeys-coworker-skills)
- [Journey skills for B2B](https://experienceleague.adobe.com/en/docs/journey-optimizer-b2b/user/ai-capabilities/coworker-skills/journey-skills)
- [Coworker Chat workflows (audiences)](https://experienceleague.adobe.com/en/docs/coworker/content/chat/use-cases/workflows)
- [Coworker for AI Platforms](https://experienceleague.adobe.com/en/docs/coworker/content/ai-platforms)
- [Coworker Projects overview](https://experienceleague.adobe.com/en/docs/coworker/content/projects/overview)
- [Launch and manage a campaign](https://experienceleague.adobe.com/en/docs/cx-enterprise-coworker/content/campaigns/launch-manage-campaign)
- [Coworker plugins](https://experienceleague.adobe.com/en/docs/cx-enterprise-coworker/content/customizations/plugins/what-are-plugins)
- [Introducing CX Enterprise Coworker (blog)](https://business.adobe.com/blog/introducing-cx-enterprise-coworker)
