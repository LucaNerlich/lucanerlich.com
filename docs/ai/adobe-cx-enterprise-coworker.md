---
title: Adobe CX Enterprise Coworker
description: Official naming, modules (Chat, Projects, Coworker for teams), Enterprise harness architecture, governance, and Mermaid diagrams for how Adobe's agentic CX coworker connects AEM, Journey Optimizer, Real-Time CDP, and open MCP tools.
order: 36
---

# Adobe CX Enterprise Coworker

**Adobe CX Enterprise Coworker** (often shortened to *Coworker* or *CX Coworker*) is Adobe's
agentic teammate for customer experience and marketing work. You describe a goal in natural
language; Coworker plans multi-step work, executes it across licensed Adobe CX Enterprise apps and
connected systems, validates results, and returns finished work for human approval.

Adobe announced general availability in June 2026. Experience League now describes two modules:
**Coworker Chat** (generally available) and **Coworker Projects** (limited availability). A third
experience, **Coworker for teams**, is a separate standalone app for small marketing teams, offered
as a free trial through December 31, 2026 in North America only. The product page and launch blog
still call that campaign experience **Coworker Campaigns**, and the old Campaigns docs now redirect
to Coworker for teams.

**Coworker Chat** is the next step after **AI Assistant** and **Adobe Experience Platform Agent
Orchestrator**. Everything AI Assistant did (product knowledge, operational and data insights) is
still there, but Chat can *complete* workflows rather than only answer questions. Coworker works
alongside Adobe's specialized AEP Agents rather than replacing them (see
[Enterprise harness](#enterprise-harness)).

Licensing differs from the older Agent Orchestrator path. A pre-GA Experience League page (last
updated May 21, 2026) lists Coworker Chat and Campaigns as **AI-first** applications: their agentic
features come with the Coworker license, without a separate Agent Orchestrator license. Coworker
inputs consume **AI credits**, currently **25 AI credits per input** at an introductory rate that
Adobe says is time-limited and subject to change. Adobe enables Coworker for organizations on a
rolling basis, and your Adobe account team handles licensing and enablement. Inside Coworker, you
can only do what your existing permissions in each compatible app allow.

> [!note]
> Product naming and capability lists change as Adobe expands connectors. Treat the diagrams here as
> a map of the public architecture Adobe documents today. Check the Coworker
> [release notes](https://experienceleague.adobe.com/en/docs/coworker/content/more-resources/release-notes)
> and
> [documentation updates](https://experienceleague.adobe.com/en/docs/coworker/content/more-resources/documentation-updates)
> for changes since December 2026.

## Product surface

| Experience | Role | Status (Experience League, December 2026) |
|------------|------|-------------------------------------------|
| **Coworker Chat** | Conversational plan → execute → validate → approve loop across CX Enterprise apps | Generally available; licensed through your Adobe account team |
| **Coworker Projects** | Shared projects built from reusable workflow templates, with approval gates across teams | Limited availability (the product page still says "coming soon") |
| **Coworker for teams** | Standalone app at `coworker-teams.adobe.com`: campaign goal → strategy, audience, on-brand emails, journey, launch | Free trial through December 31, 2026, North America only; the product page calls it *Coworker Campaigns* |

Chat and Projects are modules of CX Enterprise Coworker and share its building blocks: the
Enterprise harness, skills, MCP connectors, governance, and Memory. Collaboration (one project
thread per initiative) is Projects-only. Coworker for teams is "not part of another CX Enterprise
application", and Experience League does not list it under those shared building blocks. It has its
own skills, connectors (Marketo Engage, HubSpot, Databricks, Salesforce), and CSV audience uploads.

Compatible CX Enterprise applications for Chat: Real-Time CDP B2C Edition (B2B coming soon),
Journey Optimizer B2C and B2B editions, Adobe Campaign v8, Customer Journey Analytics (including the
B2B edition), Content Analytics, Marketing Campaign Analytics, Adobe Analytics, Adobe Target,
**AEM**, Workfront, Marketo Engage, and Marketo Optimizer. The Coworker home page still lists the
B2B editions of Journey Optimizer and Customer Journey Analytics as coming soon.

```mermaid
architecture-beta
    group modules(cloud)[CX Enterprise Coworker]
    group teams(cloud)[Standalone trial app]

    service user(internet)[Practitioner]
    service chat(server)[Chat] in modules
    service projects(server)[Projects] in modules
    service harness(server)[Enterprise harness] in modules
    service audit(database)[Audit trail] in modules
    service fteams(server)[Coworker for teams] in teams

    user:R -- L:chat
    user:R -- L:projects
    user:B -- T:fteams
    chat:R -- L:harness
    projects:R -- L:harness
    harness:R -- L:audit
    align column chat projects
```

Open Chat from the CX Enterprise application selector, the direct link
`experience.adobe.com/#/coworker`, the **Ask Coworker** icon in the right rail of supported apps, CX
Enterprise Home, or the **Apps** menu. Projects targets long-running, multi-stakeholder work.
Authorized users create and publish project templates, and practitioners start projects from them.
Adobe includes five templates: Unified audiences and orchestrated journeys, Enterprise brief to
campaign launch, Paid media campaign, Campaign and journey health watch, and Experiment performance
review.

## Enterprise harness

The orchestration layer behind Chat and Projects is the **Enterprise harness** (Experience League
wording; the product page says **CX Enterprise harness**). It turns a goal into completed work
through a continuous loop of reasoning, skill selection, execution, and validation, with error
recovery and parallel execution. Each loop is grounded in skill files, business context, and live
tools (via **MCP**). The product page adds that the harness retries until work is completed (not
just attempted) and splits complex tasks into parallel workstreams before reuniting the results.

Chat **Memory** is narrower than the product page's "Enterprise context and memory" pitch. It saves
professional preferences and working defaults only when a user explicitly asks. It does not infer
habits from ordinary conversation, and Adobe says not to use it as an organizational knowledge base.

Adobe positions its specialized agents (Audience, Journey, Brand Experience, Data Insights, and
others) as *complementary*. They encode domain blueprints, and Coworker acts as the team captain that
sequences skills across tools and marketers, so it builds on those agents rather than replacing them.
Open standards called out publicly include **Model Context Protocol (MCP)** and **Agent-to-Agent
(A2A)**. A2A appears mainly in Adobe News announcements, while Experience League product docs
emphasize MCP and the harness.

This harness is Adobe's product orchestration layer -- not the same topic as the coding-agent
[AI Agent Harnesses](./agent-harnesses.md) page on this site.

```mermaid
architecture-beta
    group grounding(cloud)[Grounding]
    group loop(cloud)[Harness loop]

    service goal(internet)[Goal]
    service skills(disk)[Skill files] in grounding
    service context(disk)[Business context and user Memory] in grounding
    service llm(server)[Reason and plan] in loop
    service gov(server)[Governance check] in loop
    service tools(server)[MCP tool calls] in loop
    service validate(server)[Validate] in loop
    service data(database)[Product data]
    service review(internet)[Return for approval]

    goal:R --> L:llm
    skills:B -- T:llm
    context:B -- T:llm
    llm:R --> L:gov
    gov:R --> L:tools
    tools:T -- B:data
    tools:B --> T:validate
    validate:L -[retry]-> B:llm
    validate:R -[done]-> L:review
```

### Extensibility: plugins, skills, MCP

**Customizations** in Coworker Chat has five tabs: **Skills**, **Integrations** (MCP servers),
**Marketplaces**, **Plugins**, and **Memory**.

| Concept | What it is |
|---------|------------|
| **Skill** | Reusable task playbook Coworker loads when relevant, or you invoke with `/` |
| **Integration** | MCP server connection to Adobe or third-party tools (SSE or HTTP; optional auth and headers) |
| **Plugin** | Installable package that *bundles* skills + MCP servers for a business function |
| **Marketplace** | Registry of plugins you browse and install from; admins can add one from a GitHub repository |
| **Memory** | Preferences a user explicitly asks Coworker to save; view, delete, or turn off per user |

Experience League names Journey Optimizer, Campaign v8, Real-Time CDP, Target, and Workfront as
Integration targets. Skills are the playbooks that use those tools. A Plugin is only a packaging
unit: Skills and Integrations also appear as their own tabs without going through a Plugin, and
uninstalling a plugin removes everything it bundles. Admins decide which marketplaces and plugins
the organization gets, and whether users can install or remove plugins themselves. Installing a
plugin does **not** bypass product permissions: Coworker still only performs actions the signed-in
user is already authorized to take.

The product page also advertises prebuilt connections to Jira, Slack, and SharePoint. Those are
outbound tools Coworker calls (its "Open MCP connectivity" layer), not ways to reach Coworker -- for
that direction, see [Coworker for AI Platforms](#open-access-coworker-for-ai-platforms).

```mermaid
architecture-beta
    group customize(cloud)[Customizations]
    group apps(cloud)[Adobe apps via MCP]

    service chat(internet)[Coworker Chat]
    service memory(disk)[Memory] in customize
    service skill(disk)[Skills] in customize
    service integ(server)[Integrations] in customize
    service plugin(server)[Plugins] in customize
    service market(server)[Marketplaces] in customize
    service ajo(server)[Journey Optimizer] in apps
    service rtcdp(database)[Real-Time CDP] in apps
    service workfront(server)[Workfront] in apps

    chat:B -- T:memory
    chat:B -- T:skill
    chat:B -- T:integ
    plugin:T -[bundles]- B:skill
    plugin:T -[bundles]- B:integ
    market:R -[lists]- L:plugin
    integ:R -- L:rtcdp{group}
    align column ajo rtcdp workfront
```

The diagram shows three example apps; Target and Campaign v8 connect through Integrations the same
way.

## Governance and human checkpoints

Governance is a shared building block. Coworker inherits permissions from your Adobe organization
and from each compatible app, checks actions before they run, and keeps an audit trail of actions,
policy decisions, and human approvals. Approval is a checkpoint you configure, not a gate on every
action:

- **Chat:** turn on **Plan mode** to review and approve a step-by-step plan before Coworker acts.
  With Plan mode off, it starts right away. Adobe recommends Plan mode for complex tasks or tasks that
  change data. Some skills add their own approval step, such as previewing a B2B journey before the
  draft is written.
- **Projects and the agentic workflow builder:** teams set approval checkpoints and decide how much
  autonomy Coworker has at each stage.

This matches the [human-in-the-loop](./human-in-the-loop.md) pattern: the agent proposes and executes
within bounds, and people approve high-impact steps.

```mermaid
architecture-beta
    service agent(server)[Coworker action]
    service policy(disk)[Permission and policy check]
    service approval(internet)[Approval checkpoint]
    service exec(server)[Run in app]
    service audit(database)[Audit trail]

    agent:R --> L:policy
    policy:R -[if configured]-> L:approval
    approval:R -[approved]-> L:exec
    policy:T -[no checkpoint]-> T:exec
    agent:B -- L:audit
    policy:B -- T:audit
    approval:B -- R:audit
```

### Administration

Coworker administrators are users who are **System Admin** for the organization or **Product Admin**
for Adobe Experience Platform in Admin Console. Under **Admin settings** > **Access control**, they
turn Coworker access on or off for the whole organization and add overrides for specific users or
user groups (Coworker user groups are separate from Admin Console groups). **Audit** gives
administrators a record of the actions Coworker takes across the organization. Access control and
Audit are both rolling out progressively, so some organizations don't see them yet.

## AEM integration

In **AEM as a Cloud Service**, Coworker Chat collaborates with AEM agentic capabilities so authors
query, analyze, and act with natural language instead of hopping UIs. Public AEM docs highlight
skills around brand experience / modernization / production, content create and update (including
Figma → visual content fragments), forms, development support, onboarding, Content Advisor discovery
/ optimization, and brand governance.

Access patterns include the **Ask Coworker** icon (right rail), Coworker from CX Enterprise Home,
and the Apps menu. Typical AEM prompts Adobe documents: generate channel-ready assets, check brand
compliance, author or update Sites pages, onboard Assets, and accelerate experimentation with
**Adobe Target** on AEM-hosted sites (Target is a separate CX app, not part of AEMaaCS). The
Experience League Learn page also covers data insights in **Customer Journey Analytics** (for
example, page views and CTA clicks on AEM-hosted sites) and personalized engagement on AEM-hosted
sites with **Journey Optimizer** journeys.

```mermaid
architecture-beta
    group coworker(cloud)[Coworker]
    group aemcs(cloud)[AEM as a Cloud Service]

    service author(internet)[Author]
    service rail(server)[Ask Coworker] in coworker
    service harness(server)[Enterprise harness] in coworker
    service sites(server)[Sites] in aemcs
    service assets(disk)[Assets] in aemcs
    service target(server)[Adobe Target]

    author:R -- L:rail
    rail:R -- L:harness
    harness:B -- T:sites{group}
    harness:R -- L:target
    align row sites assets
```

For Sling / JCR / publish topology (orthogonal to Coworker), see [AEM Architecture](../aem/architecture.md).

## Journey Optimizer and data apps

**Adobe Journey Optimizer** exposes Coworker journey skills for creation, analysis, and related
flows. Capabilities differ slightly between B2C Journey Optimizer and Journey Optimizer B2B Edition:

- **Journey Create (B2C):** describe a journey in natural language (or upload a flowchart image);
  search existing audiences (needs the View Segments permission) and create new audiences (needs
  Manage Segments); walk through event-triggered, audience-targeted, business-event,
  audience-qualification, and conditional flows.
- **Journey Create (B2B):** turn a brief into a validated account or person journey graph; resolve a
  *named* audience to its Experience Platform audience ID; preview the graph; create a **draft only
  after explicit approval**. The B2B creation skill does not discover audiences, configure node
  rules, author message copy, publish, or delete journeys.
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
    service harness(server)[Enterprise harness]
    service cdp(database)[Real-Time CDP] in cx
    service ajo(server)[Journey Optimizer] in cx
    service cja(server)[CJA insights] in cx

    chat:R -- L:harness
    harness:R -- L:cdp
    harness:R -- L:ajo
    harness:R -- L:cja
    cdp:B -[audiences]-> T:ajo
    align column cdp ajo cja
```

### Coworker ↔ Journey Optimizer flows

How practitioners use Coworker with AJO, based on Experience League journey and audience docs:

1. Open **Coworker Chat** and describe the journey goal (text brief, or B2C flowchart image).
2. Coworker uses journey skills to shape the graph. For B2C it can search audiences (View Segments)
   or create them (Manage Segments); for B2B it only resolves a named audience ID.
3. Review the proposed journey. B2B requires **explicit preview approval** before a draft is written;
   B2C docs emphasize conversational creation and configuration without the same crisp
   approve-before-draft contract in the overview.
4. Draft lands in Journey Optimizer (still unpublished). Follow-up skills configure nodes (B2B rules
   skill), generate channel content where available, or run Analyze / observability checks.
5. Audience inventory work (search, evaluate size, create from natural language, publish) runs
   through Real-Time CDP skills in the same Chat surface, then feeds AJO targeting.

```mermaid
architecture-beta
    group ajo(cloud)[Journey Optimizer]

    service marketer(internet)[Marketer brief]
    service chat(server)[Coworker Chat]
    service analyze(server)[Journey Analyze skill] in ajo
    service create(server)[Journey Create skill] in ajo
    service live(server)[Live journeys] in ajo
    service draft(disk)[Draft journey] in ajo
    service audiences(database)[RT-CDP audience skills]

    marketer:B -- T:chat
    chat:R -- L:analyze
    chat:R -- L:create
    analyze:R -[reads]- L:live
    create:R -[creates]-> L:draft
    create:B -[B2C only]- T:audiences
    align column analyze create
```

## Open access: Coworker for AI Platforms

Experience League calls this **Coworker for AI Platforms**; the product page calls the access layer
the **Coworker gateway**. Teams reach Coworker over MCP from seven supported platforms: Microsoft 365
Copilot, ChatGPT, Claude, Gemini Enterprise, AWS Quick, IBM watsonx Orchestrate, and Databricks Genie
One. Platforms that connect by URL use `https://mcp.coworker.experience.adobe.io`. You cannot connect
a custom agentic harness outside that list; Adobe asks you to request additional platforms through
your Adobe representative.

Coworker in those platforms returns **read-only marketing insights**. It inherits the signed-in
Adobe identity's permissions, does **not** modify customer data, and does **not** support every Chat
capability (for example, Firefly image generation is unavailable through Claude). There is no extra
cost: usage draws from the same AI credits as other Coworker features. Coworker starts with your
default sandbox and data view; change them with `switch sandbox to <sandbox>` or
`switch dataview to <dataview>`. Treat it as a read-only subset of Chat, not capability parity.

```mermaid
architecture-beta
    group external(cloud)[External AI platforms]
    group adobe(cloud)[Adobe CX Enterprise]

    service copilot(internet)[M365 Copilot] in external
    service claude(internet)[Claude] in external
    service chatgpt(internet)[ChatGPT] in external
    service gateway(server)[Coworker gateway] in adobe
    service harness(server)[Enterprise harness] in adobe
    service apps(database)[CX Enterprise apps] in adobe

    copilot:B -- T:gateway
    claude:B -- T:gateway
    chatgpt:B -- T:gateway
    gateway:R -- L:harness
    harness:R -[read only]- L:apps
```

## How this maps to agent patterns on this site

| Coworker concept | Pattern elsewhere on this site |
|------------------|--------------------------------|
| Harness + skill loop | [AI Agents](./agents.md), [Agent Skills](./skills.md) |
| MCP servers / AI Platforms gateway | [MCP & A2A in Production](./mcp-and-a2a-in-production.md) |
| Plan mode and approval checkpoints | [Human-in-the-Loop](./human-in-the-loop.md) |
| Chat vs Projects vs Coworker for teams | [AI in Products](./ai-in-products.md) interaction models |

Diagrams on this page use Mermaid `architecture-beta` **icons mode** with Pele's built-in icons
(`cloud`, `database`, `disk`, `internet`, `server` -- prefer these over `blank`). See the
[Architecture Cookbook](../building-for-the-web/mermaid-architecture-blocks.md#cloud-and-service-icons)
and the [Mermaid playground](/apps/mermaid-playground/).

## Sources

Public Adobe material used for this page (retrieved December 8, 2026):

- [CX Enterprise Coworker overview (Experience League)](https://experienceleague.adobe.com/en/docs/coworker/content/home)
- [Coworker Chat overview](https://experienceleague.adobe.com/en/docs/coworker/content/chat/overview)
- [Get started with Coworker Chat](https://experienceleague.adobe.com/en/docs/coworker/content/chat/ui-guide)
- [Coworker Chat workflows (audiences)](https://experienceleague.adobe.com/en/docs/coworker/content/chat/use-cases/workflows)
- [Coworker Projects overview](https://experienceleague.adobe.com/en/docs/coworker/content/projects/overview)
- [Coworker for teams overview](https://experienceleague.adobe.com/en/docs/coworker/content/coworker-for-teams/overview)
- [Launch and manage a campaign (Coworker for teams)](https://experienceleague.adobe.com/en/docs/coworker/content/coworker-for-teams/launch-manage-campaign)
- [Coworker plugins](https://experienceleague.adobe.com/en/docs/coworker/content/customizations/plugins/what-are-plugins)
- [Manage plugins and marketplaces](https://experienceleague.adobe.com/en/docs/coworker/content/customizations/plugins/manage-plugins-for-your-org)
- [Memory in Coworker](https://experienceleague.adobe.com/en/docs/coworker/content/customizations/memory/what-is-memory)
- [Access control for Coworker](https://experienceleague.adobe.com/en/docs/coworker/content/administration/access-control)
- [Audit Coworker events](https://experienceleague.adobe.com/en/docs/coworker/content/administration/audit)
- [Coworker for AI Platforms](https://experienceleague.adobe.com/en/docs/coworker/content/ai-platforms)
- [Coworker release notes](https://experienceleague.adobe.com/en/docs/coworker/content/more-resources/release-notes)
- [Coworker documentation updates](https://experienceleague.adobe.com/en/docs/coworker/content/more-resources/documentation-updates)
- [Agentic AI in CX Enterprise](https://experienceleague.adobe.com/en/docs/cx-enterprise-ai/experience-cloud-ai/overview/agentic-ai) (last updated May 21, 2026, before GA)
- [AI credits consumption](https://experienceleague.adobe.com/en/docs/cx-enterprise-ai/experience-cloud-ai/overview/ai-credit-consumption)
- [Agentic capabilities in AEM](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/ai-in-aem/agentic-capabilities/overview)
- [Coworker and AEM (Experience League Learn)](https://experienceleague.adobe.com/en/docs/experience-manager-learn/cloud-service/coworker/aem-in-coworker)
- [Coworker for journeys (Journey Optimizer)](https://experienceleague.adobe.com/en/docs/journey-optimizer/using/orchestrate-journeys/journeys-coworker-skills)
- [Journey skills for B2B](https://experienceleague.adobe.com/en/docs/journey-optimizer-b2b/user/ai-capabilities/coworker-skills/journey-skills)
- [CX Enterprise Coworker product page](https://business.adobe.com/products/cx-enterprise-coworker.html)
- [AI Assistant capabilities in Coworker (product FAQ)](https://business.adobe.com/products/cx-enterprise-coworker/ai-assistant.html)
- [GA announcement (Adobe News)](https://news.adobe.com/news/2026/06/adobe-announces-general-availability-of-cx-enterprise-coworker)
- [Introducing CX Enterprise Coworker (blog)](https://business.adobe.com/blog/introducing-cx-enterprise-coworker)
