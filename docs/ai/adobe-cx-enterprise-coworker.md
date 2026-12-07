---
title: Adobe CX Enterprise Coworker
description: Official naming, modules, CX Enterprise harness architecture, and Mermaid diagrams for how Adobe's agentic CX coworker connects AEM, Journey Optimizer, Real-Time CDP, and open MCP tools.
order: 37
---

# Adobe CX Enterprise Coworker

**Adobe CX Enterprise Coworker** (often shortened to *Coworker* or *CX Coworker*) is Adobe's
generally available agentic teammate for customer experience and marketing work. You describe a goal
in natural language; Coworker plans multi-step work, executes it across licensed Adobe CX Enterprise
apps and connected systems, validates results, and returns finished work for human approval.

It is the evolution of **AI Assistant** plus **Adobe Experience Platform Agent Orchestrator**: product
knowledge and insights still work, but Coworker can *complete* workflows rather than only answer
questions. Licensing is typically via **AI Credits**; Chat access still requires licenses for the
underlying CX Enterprise products it acts in.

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
| **Coworker Campaigns** | Goal / brief → on-brand campaign plan, assets, journey map | Available as AI-first offering |
| **Coworker Projects** | Multi-team, multi-timeline coordination with autonomy checkpoints | Documented as coming soon |

Compatible CX Enterprise applications called out for Chat include Real-Time CDP (B2C; B2B coming
soon), Journey Optimizer (B2C / B2B), Adobe Campaign v8, Customer Journey Analytics, Content /
Marketing Campaign Analytics, Adobe Analytics, Adobe Target, **AEM**, Workfront, Marketo Engage, and
Marketo Optimizer.

```mermaid
architecture-beta
    group surfaces(cloud)[Coworker modules]
    group runtime(cloud)[Orchestration]

    service user(internet)[Practitioner]
    service chat(server)[Chat] in surfaces
    service campaigns(server)[Campaigns] in surfaces
    service projects(blank)[Projects] in surfaces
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
Protocol (MCP)** and **Agent-to-Agent (A2A)**.

```mermaid
architecture-beta
    group loop(cloud)[Harness loop]
    group store(cloud)[Grounding]

    service goal(internet)[Natural language goal]
    service llm(server)[LLM reasoning] in loop
    service skills(disk)[Skill files] in store
    service memory(disk)[Enterprise memory] in store
    service tools(server)[MCP tool calls] in loop
    service gov(blank)[Governance gate] in loop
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

Customizations in Coworker Chat group **Skills**, **Integrations** (MCP servers), **Marketplaces**,
**Plugins**, and **Memory**.

| Concept | What it is |
|---------|------------|
| **Skill** | Reusable task instructions (`SKILL.md`-style) Coworker loads when relevant, or you invoke with `/` |
| **MCP server** | Governed connection to Adobe or third-party tools (SSE or HTTP; optional auth headers) |
| **Plugin** | Installable package that bundles skills + MCP servers for a business function |
| **Marketplace** | Catalog where plugins are discovered per org enablement |

Installing a plugin does **not** bypass product permissions: Coworker still only performs actions the
signed-in user is already authorized to take in the underlying apps.

```mermaid
architecture-beta
    group customize(cloud)[Customizations]
    group targets(cloud)[Connected targets]

    service chat(internet)[Coworker Chat]
    service plugin(server)[Plugin] in customize
    service skill(disk)[Skills] in customize
    service mcp(server)[MCP servers] in customize
    service ajo(server)[Journey Optimizer] in targets
    service rtdcp(database)[Real-Time CDP] in targets
    service workfront(blank)[Workfront] in targets
    service target(blank)[Adobe Target] in targets

    chat:R -- L:plugin
    plugin:B -- T:skill
    plugin:B -- T:mcp
    mcp:R -- L:ajo
    mcp:R -- L:rtdcp
    mcp:R -- L:workfront
    mcp:R -- L:target
```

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
    service gate(blank)[Approval gate] in control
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
**Adobe Target** on AEM-hosted sites.

```mermaid
architecture-beta
    group aemcs(cloud)[AEM as a Cloud Service]
    group coworker(cloud)[Coworker]

    service author(internet)[Author]
    service rail(server)[Ask Coworker] in coworker
    service harness(server)[CX harness] in coworker
    service sites(server)[Sites] in aemcs
    service assets(disk)[Assets] in aemcs
    service target(blank)[Adobe Target]

    author:R -- L:rail
    rail:R -- L:harness
    harness:B -- T:sites
    harness:B -- T:assets
    harness:R -- L:target
```

For Sling / JCR / publish topology (orthogonal to Coworker), see [AEM Architecture](../aem/architecture.md).

## Journey Optimizer and data apps

**Adobe Journey Optimizer** exposes Coworker skills such as Journey Create and Journey Analyze:
describe a journey (or upload a flowchart image), resolve audiences, preview a validated graph, and
create a **draft** after explicit approval. Analyze skills surface audience overlap, schedule
collisions, fallout, and broken configurations. B2B Edition adds account / person journey lookup,
creation, and node-rule skills with the same approve-before-write model.

Audience work typically lands in **Real-Time CDP** (search existing audiences, estimate reach, flag
duplicates, apply naming and governance). Insights skills lean on Customer Journey Analytics and
related analytics apps. Cross-app workflows are the point: one Chat thread can touch CDP audiences,
AJO journeys, AEM content, and Target experiments without the practitioner stitching UIs by hand.

```mermaid
architecture-beta
    group cx(cloud)[CX data and journeys]

    service chat(internet)[Coworker Chat]
    service harness(server)[CX harness]
    service ajo(server)[Journey Optimizer] in cx
    service cdp(database)[Real-Time CDP] in cx
    service cja(disk)[CJA insights] in cx

    chat:R -- L:harness
    harness:B -- T:ajo
    harness:B -- T:cdp
    harness:R -- L:cja
    ajo:L -- R:cdp
```

## Open access: Coworker gateway

Coworker is headless-friendly: Adobe documents a **Coworker gateway** so teams can reach the same
governed capabilities from external AI platforms (for example Microsoft 365 Copilot, Claude, and
ChatGPT) over MCP, plus prebuilt connections such as Jira, Slack, and SharePoint. Custom agents can
register skills into the same workflows.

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

For Mermaid `architecture-beta` syntax (built-in icons only: `cloud`, `database`, `disk`, `internet`,
`server`, `blank`), see the
[Architecture Cookbook](../building-for-the-web/mermaid-architecture-blocks/) and the
[Mermaid playground](/apps/mermaid-playground/).

## Sources

Public Adobe material used for this page (retrieved December 2026):

- [Coworker Chat overview (Experience League)](https://experienceleague.adobe.com/en/docs/coworker/content/chat/overview)
- [CX Enterprise Coworker product page](https://business.adobe.com/products/cx-enterprise-coworker.html)
- [GA announcement (Adobe News)](https://news.adobe.com/news/2026/06/adobe-announces-general-availability-of-cx-enterprise-coworker)
- [Agentic capabilities in AEM](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/ai-in-aem/agentic-capabilities/overview)
- [Coworker and AEM (Experience League Learn)](https://experienceleague.adobe.com/en/docs/experience-manager-learn/cloud-service/coworker/aem-in-coworker)
- [Agentic AI in CX Enterprise](https://experienceleague.adobe.com/en/docs/cx-enterprise-ai/experience-cloud-ai/overview/agentic-ai)
- [Coworker for journeys (Journey Optimizer)](https://experienceleague.adobe.com/en/docs/journey-optimizer/using/orchestrate-journeys/journeys-coworker-skills)
- [Coworker plugins](https://experienceleague.adobe.com/en/docs/cx-enterprise-coworker/content/customizations/plugins/what-are-plugins)
- [Introducing CX Enterprise Coworker (blog)](https://business.adobe.com/blog/introducing-cx-enterprise-coworker)
