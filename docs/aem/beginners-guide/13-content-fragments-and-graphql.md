---
title: "Content Fragments & GraphQL"
sidebar_label: "Content Fragments & GraphQL"
description: Content Fragment Models, creating and managing fragments, the AEM GraphQL API, persisted queries, and headless content delivery.
slug: /aem/beginners-guide/content-fragments-and-graphql
tags: [aem, beginners]
keywords:
  - aem content fragments
  - aem graphql
  - aem headless
  - aem content fragment models
  - aem persisted queries
sidebar_position: 13
order: 13
---

# Content Fragments & GraphQL

Content Fragments are **channel-neutral, structured content** - text, images, data - stored independently of any page
layout. Combined with GraphQL, they enable **headless** content delivery to any frontend: websites, mobile apps, digital
signage, or anything that speaks HTTP.

## Content Fragments vs pages

```mermaid
flowchart TD
    subgraph traditional [Traditional - Pages]
        Page["Page"]
        Layout["Layout + Components"]
        Content1["Content"]
        Page --> Layout
        Layout --> Content1
    end

    subgraph headless [Headless - Content Fragments]
        CF["Content Fragment"]
        GraphQL["GraphQL API"]
        Website["Website"]
        App["Mobile App"]
        Other["IoT / Signage"]
        CF --> GraphQL
        GraphQL --> Website
        GraphQL --> App
        GraphQL --> Other
    end
```

| Feature      | Pages                              | Content Fragments             |
|--------------|------------------------------------|-------------------------------|
| **Layout**   | Tied to AEM templates              | No layout - pure data        |
| **Delivery** | AEM renders HTML                   | Client renders (any format)   |
| **Reuse**    | One page = one URL                 | One fragment = many consumers |
| **Editing**  | Page editor with components        | Content Fragment editor       |
| **API**      | Sling model export (`.model.json`) | GraphQL API                   |

## Content Fragment Models

A Content Fragment Model defines the **structure** of a fragment - like a database schema. Models are created in the
configuration:

### Create a model

1. Go to **Tools** > **General** > **Content Fragment Models**
2. Select your configuration folder (**My Site**)
3. Click **Create**
4. Name: **Article**
5. Click **Open** to add fields

### Common field types

| Field type             | Description               | Example             |
|------------------------|---------------------------|---------------------|
| **Single line text**   | Short text                | Title, author name  |
| **Multi line text**    | Long text with formatting | Body, description   |
| **Number**             | Integer or float          | Rating, price       |
| **Boolean**            | True/false                | Featured, published |
| **Date and Time**      | Date/time picker          | Publish date        |
| **Enumeration**        | Predefined options        | Category, status    |
| **Tags**               | AEM tags                  | Topic tags          |
| **Content Reference**  | Link to other content     | Related page        |
| **Fragment Reference** | Link to another CF        | Author fragment     |
| **JSON Object**        | Arbitrary JSON            | Metadata            |
| **Tab Placeholder**    | Visual tab separator      | Organize fields     |

### Article model example

Create these fields for an Article model:

| Field          | Type               | Configuration             |
|----------------|--------------------|---------------------------|
| Title          | Single line text   | Required                  |
| Slug           | Single line text   | Required, unique          |
| Body           | Multi line text    | Rich text, required       |
| Excerpt        | Multi line text    | Plain text                |
| Featured Image | Content Reference  | Asset reference           |
| Publish Date   | Date and Time      | Date only                 |
| Featured       | Boolean            | Default: false            |
| Author         | Fragment Reference | References Author model   |
| Category       | Enumeration        | tech, business, design    |
| Tags           | Tags               | -                        |

### Author model example

Create a separate **Author** model:

| Field  | Type                        |
|--------|-----------------------------|
| Name   | Single line text (required) |
| Bio    | Multi line text             |
| Avatar | Content Reference           |
| Email  | Single line text            |

## Creating Content Fragments

### Via the Assets console

1. Go to **Assets** > **Files**
2. Navigate to your content folder (e.g., `/content/dam/mysite/articles`)
3. Click **Create** > **Content Fragment**
4. Select the **Article** model
5. Enter a name and fill in the fields
6. Click **Create**

### Fragment editor

The Content Fragment editor shows your model's fields in a structured form:

- **Single-line fields** appear as text inputs
- **Multi-line fields** show a rich text editor or plain text area
- **Fragment references** show a picker for other fragments
- **Tab placeholders** organize fields into tabs

### Variations

Content Fragments support **variations** - alternate versions of the same content:

- **Master** - the default version
- Named variations - e.g., "Summary", "Mobile", "Newsletter"

Each variation starts as a copy of Main (called Master in 6.5); later edits to Main are not inherited - use Sync to copy them over.

## The GraphQL API

AEM generates the GraphQL schema from your enabled Content Fragment Models - no code needed. Before querying, create (and publish) an endpoint for your configuration under **Tools > General > GraphQL**.

### GraphQL endpoint

GraphQL endpoints are configuration-specific (not always a single `global` endpoint). A common local SDK pattern is:

```text
http://localhost:4502/content/_cq_graphql/<configuration>/endpoint.json
```

The endpoint node is stored at `/content/cq:graphql/<configuration>/endpoint`; in request URLs, use the
`_cq_graphql` form shown above.

Replace `<configuration>` with your site configuration name (for example `mysite`). Endpoint paths can differ by setup
and AEM version, so verify in your GraphQL/endpoint UI before integrating clients.

Use GraphiQL from the AEM GraphQL tooling UI for development and schema exploration.

### Field name mapping

GraphQL field names are derived from the Content Fragment Model field **Property Name**. When you create a field from
a label like "Publish Date", AEM typically generates the property name `publishDate`, which is then exposed in
GraphQL. Field names are **case-sensitive** in queries. Use the GraphiQL IDE's schema explorer to verify exact field
names if queries return `null` unexpectedly.

### Basic queries

**List all articles:**

```graphql
{
  articleList {
    items {
      _path
      title
      slug
      excerpt {
        plaintext
      }
      publishDate
      featured
      category
    }
  }
}
```

**Get a specific article by path:**

```graphql
{
  articleByPath(_path: "/content/dam/mysite/articles/getting-started") {
    item {
      title
      slug
      body {
        html
        plaintext
      }
      publishDate
      author {
        name
        bio {
          plaintext
        }
      }
    }
  }
}
```

### Filtering

```graphql
{
  articleList(
    filter: {
      category: { _expressions: [{ value: "tech", _operator: EQUALS }] }
      featured: { _expressions: [{ value: true, _operator: EQUALS }] }
    }
  ) {
    items {
      title
      excerpt {
        plaintext
      }
      publishDate
    }
  }
}
```

### Sorting and pagination

```graphql
{
  articleList(
    sort: "publishDate DESC"
    limit: 10
    offset: 0
  ) {
    items {
      title
      publishDate
    }
  }
}
```

For cursor-based pagination, use the generated `<model>Paginated` query:

```graphql
{
  articlePaginated(first: 10, after: "cursor-from-pageInfo") {
    edges {
      cursor
      node {
        title
        publishDate
      }
    }
    pageInfo {
      endCursor
      hasNextPage
    }
  }
}
```

### Rich text fields

Multi-line text fields with rich text can return multiple formats (available fields can vary by setup/version):

```graphql
{
  articleByPath(_path: "/content/dam/mysite/articles/example") {
    item {
      body {
        html        # Rendered HTML
        plaintext   # Plain text (stripped)
        json        # Structured JSON
      }
    }
  }
}
```

### Fragment references

When an Article references an Author:

```graphql
{
  articleList {
    items {
      title
      author {
        name
        bio {
          plaintext
        }
        avatar {
          ... on ImageRef {
            _path
            width
            height
          }
        }
      }
    }
  }
}
```

## Persisted queries

Persisted queries are **pre-defined, cached, server-side queries**. They are recommended for production:

### Create a persisted query

Persisted queries should be created and managed through AEM GraphQL tooling/workflow (and promoted as code/config), then
executed via the persisted query endpoint.

### Execute a persisted query

```bash
# On Author (local SDK) - authentication required
curl -u admin:admin http://localhost:4502/graphql/execute.json/mysite/article-list

# On Publish - no authentication needed for public persisted queries
curl http://localhost:4503/graphql/execute.json/mysite/article-list
```

### Benefits of persisted queries

| Feature         | Ad-hoc queries           | Persisted queries          |
|-----------------|--------------------------|----------------------------|
| **Caching**     | Not cached by Dispatcher | Cached (GET request)       |
| **Security**    | Client defines the query | Server controls the query  |
| **Performance** | Parsed on every request  | Parsed once, executed many |
| **CDN**         | Cannot cache POST        | CDN-cacheable GET          |

> **Best practice:** Always use persisted queries in production. Ad-hoc queries are for development and the GraphiQL IDE
> only.

## Production hardening checklist (headless)

| Area                      | Recommendation                                                        |
|---------------------------|------------------------------------------------------------------------|
| Persisted query naming    | Use stable, versioned names (e.g., `article-list-v1`)                |
| Caching                   | Prefer GET persisted queries behind Dispatcher/CDN                    |
| Query complexity          | Keep response shape minimal; avoid unbounded list fields             |
| Authorization             | Expose only intended endpoints/queries at Publish                    |
| CORS                      | Allow only trusted frontend origins (configure via the `com.adobe.granite.cors.impl.CORSPolicyImpl` OSGi config) |
| Schema evolution          | Add fields in backward-compatible ways; deprecate before removal     |
| Monitoring                | Track query latency, cache hit ratio, and error rates                |

## Headless content delivery

The typical headless flow with AEM:

```mermaid
flowchart LR
    Author["Content Author"]
    AEM["AEM Author"]
    Publish["AEM Publish"]
    CDN["CDN / Dispatcher"]
    Frontend["Frontend App"]

    Author -->|"Edit fragments"| AEM
    AEM -->|"Publish"| Publish
    Publish -->|"Persisted queries"| CDN
    CDN -->|"Cached JSON"| Frontend
```

Frontends consume the GraphQL API:

```javascript
// Fetch from a React/Next.js frontend
const response = await fetch(
  "https://publish.mysite.com/graphql/execute.json/mysite/article-list"
);
const data = await response.json();
const articles = data.data.articleList.items;
```

## Content Fragments on pages

Content Fragments can also be rendered on AEM pages using the **Content Fragment** Core Component:

1. Add a **Content Fragment** component to a page
2. Select the fragment to display
3. Choose which fields to render
4. Optionally select a variation

This bridges traditional page-based and headless approaches.

> For advanced patterns, see the [Content Fragments](/aem/content/content-fragments)
> and [Headless GraphQL](/aem/content/graphql) references.

## Summary

You learned:

- **Content Fragments** are channel-neutral structured content
- **Content Fragment Models** define the schema (field types, validation)
- How to **create and edit** fragments in the Assets console
- The **GraphQL API** auto-generated from your models
- **Querying** - filtering, sorting, pagination, rich text formats, fragment references
- **Persisted queries** for production performance and caching
- The **headless delivery flow** from author to frontend
- Using Content Fragments **on pages** with the Content Fragment component

## Official Documentation

- [Content Fragments (Experience League)](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/content-fragments/content-fragments) - models, console, authoring
- [AEM GraphQL API for Content Fragments](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/headless/graphql-api/content-fragments) - schema generation, queries, persisted queries
- [Headless delivery with GraphQL](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/sites/administering/content-fragments/content-delivery-with-graphql) - end-to-end headless flow
- [Getting Started with AEM Headless & GraphQL (tutorial)](https://experienceleague.adobe.com/en/docs/experience-manager-learn/getting-started-with-aem-headless/graphql/overview)

Next up: [Search & Indexing](./14-search-and-indexing.md) - querying content efficiently with
QueryBuilder and JCR-SQL2, and defining the Oak indexes that keep those queries fast.
