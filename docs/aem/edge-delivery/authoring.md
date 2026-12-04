---
title: Authoring models
description: Document-based authoring (Word/Docs) vs Universal Editor authoring on AEM. How they compare and how to choose.
tags: [aem, edge-delivery, authoring, universal-editor, sharepoint, google-drive]
order: 3
---

# Authoring models

EDS supports two authoring approaches. Both produce the same Content Bus output, so the
delivery pipeline doesn't care which one you pick. The choice is about **who authors**,
**where content lives**, and **how much governance** you need.

## Document-based authoring

Authors create content in **Microsoft Word** (via SharePoint) or **Google Docs** (via
Google Drive). Structured content is authored using simple tables that map to blocks.

```markdown
| Hero                    |
|-------------------------|
| ![hero.jpg](hero.jpg)   |
| Welcome to our site     |
| [Get started](/start)   |
```

This table becomes a `hero` block in the rendered HTML. The Sidekick browser extension
provides preview and publish actions from inside the document.

**Strengths**

- Zero learning curve for authors - they already know Word / Google Docs
- No AEM authoring UI needed
- Great for marketing teams, campaigns, landing pages, blog posts

**Limitations**

- Less control over deeply nested or component-driven structure
- No in-context WYSIWYG preview while editing the document
- Looser governance - anyone with access to the doc can edit

## AEM authoring + Universal Editor

Authors use the AEM content repository and the **Universal Editor** - a modern,
framework-agnostic visual editor that replaces the classic Page Editor for EDS.

**Strengths**

- Visual, in-context editing (true WYSIWYG)
- Full AEM content model (structured content, content fragments, experience fragments)
- Familiar for AEM authors migrating from traditional Sites
- Workflows, permissions, and versioning out of the box

**Limitations**

- Requires AEM as a Cloud Service
- More setup than document-based authoring

For wiring blocks into UE, see [Universal Editor](./universal-editor.md).

## Choosing an authoring model

| Criterion | Document-based | Universal Editor |
|-----------|----------------|------------------|
| Author skill level | Low (Word / Docs) | Medium (AEM UI) |
| Content complexity | Simple pages, blogs, landing pages | Complex layouts, reusable fragments |
| Governance | Loose | Structured (permissions, workflows) |
| Preview fidelity | Exact after Sidekick preview, but not in-editor | Exact in-context |
| Infrastructure | SharePoint or Google Workspace | AEM as a Cloud Service |
| Translation | Manual or external localization workflow | AEM + multi-site manager / translation integration |

You can run both side-by-side. The same site can serve a `/blog/` tree authored in
SharePoint and a `/products/` tree authored in Universal Editor - the Content Bus
makes this transparent.

## See also

- [Blocks](./blocks.md) - the rendered output of authored content
- [Universal Editor](./universal-editor.md) - wiring blocks into UE
- [Sidekick](./sidekick.md) - the Preview / Publish browser extension
- [Document-based Authoring (aem.live)](https://www.aem.live/docs/authoring) - official SharePoint/Google Drive authoring guide
- [Universal Editor Overview (Experience League)](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/developing/universal-editor/introduction) - UE architecture and concepts
- [Comparing Authoring Methods (aem.live)](https://www.aem.live/docs/authoring-guide) - when to choose document-based vs UE
