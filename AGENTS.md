# AGENTS.md

> Instructions for AI coding agents operating in this repository.

## Project Overview

**docs-renderer** static documentation site (lucanerlich.com).
Content covers AEM, Java, JavaScript, Strapi, and software design patterns.
The build engine is vendored from [docs-renderer](https://github.com/LucaNerlich/docs-renderer)
(`docs-renderer.VENDOR.md`). Content is Markdown under `docs/`; interactive demos
use `{{demo:Name}}` islands (closed registry in `src/demos/`).

- **Framework:** Vite 8 + React 19 + React Spectrum 2 (docs-renderer)
- **Package manager:** pnpm 10.x (see `packageManager` in `package.json`)
- **Node version:** ^24
- **TypeScript:** ~7 (`tsc -b` is part of `pnpm build`)
- **Search:** build-time `search-index.json` + Fuse.js (no Algolia)
- **Deployment:** Docker multi-stage build → Node `serve` on **port 3000**
  (app image). Coolify nginx gets `docker/coolify-nginx.conf` (paste into
  Custom Nginx Configuration) for `return 301` from `redirects.ts`

## Build / Dev / Serve Commands

```bash
pnpm install          # Install dependencies (always use pnpm, never npm/yarn)
pnpm start            # Vite dev server with hot reload
pnpm build            # tsc + Vite client + SSR prerender + nginx-redirects.conf
pnpm preview          # Preview production dist/
pnpm test             # plugins, redirects, splitter unit tests + demo contrast
pnpm clean            # Remove dist/ and dist-ssr/
```

### Testing

Primary verification is `pnpm build`, which fails on:
- Duplicate public routes (including `slug` collisions)
- Invalid redirect inventory (duplicate `from`, shadowing, missing `to`, cycles)
- Unknown `{{demo:Name}}` shortcodes

**Always run `pnpm build` after making changes** to verify nothing is broken.

```bash
pnpm test
```

### Prose Linting

Vale is configured for prose linting (`.vale.ini`):
```bash
vale docs/path/to/file.md
vale docs/
```
Styles: Microsoft, write-good, Vale built-ins. Applied to `*.md`.

## Code Style Guidelines

### Formatting (enforced via `.editorconfig`)

- **Indentation:** 4 spaces (all files)
- **Line endings:** LF (Unix-style)
- **Charset:** UTF-8
- **Final newline:** Always insert trailing newline
- No ESLint or Prettier is configured; follow existing patterns

### TypeScript / JavaScript

- Use `import type` for type-only imports
- Use single quotes for strings
- Use trailing commas in arrays and object literals
- Prefer `const` over `let`; avoid `var`
- ES modules (`export` / `import`) throughout
- Section separators use comment blocks with dashes:
  ```typescript
  // ------------------------------------------------------------------
  // Section name
  // ------------------------------------------------------------------
  ```

### CSS

- Docs chrome uses docs-renderer tokens in `src/styles/tokens.css` / `src/styles/`
- Demo modules may use `--custom-*` (see `src/css/custom.css`) and docs-renderer
  theme tokens from `src/styles/tokens.css` (`--accent`, `--bg`, `--text`, `--border`, …)
- Light/dark mode via `html[data-theme='dark']`

### Markdown Content

- **Frontmatter fields:** `title`, `description`, `slug`, `order`, `draft`,
  `hidden`, `search`
- **File extension:** `.md` only (no MDX)
- **Interactive demos:** sole-paragraph `{{demo:Name}}` — register names in
  `src/demos/names.ts` + `src/demos/registry.ts`
- **Diagrams:** Mermaid fenced blocks (` ```mermaid `); Pele renders SVG at build time
- **Links:** prefer relative `.md` paths or absolute site paths without a trailing slash
- **Em dashes:** Use `--` (double hyphen), not the Unicode em dash character
- **Categories:** `config.yaml` per folder (`title` / `description` / `order` /
  `expanded` / `hidden` / `draft` / `color`); the root `docs/config.yaml` also
  accepts a `theme` block with `light` / `dark` CSS color token overrides (see
  `plugins/theme.ts`); category index pages are `index.md` (often with `slug`)
- **Sidebar ordering:** `order` in frontmatter / `config.yaml`.
- **Trailing slashes:** Canonical public routes have no trailing slash (`/` for
  the site root). `slug` frontmatter is normalized by the engine; `/page/` hard
  loads 301 to `/page` (nginx + Vite start/preview).
- **`hidden` vs search:** `hidden: true` removes a page from the sidebar only;
  it still enters `search-index.json` (so apps, changelog, legal pages stay
  findable). Drafts are skipped entirely. Set `search: false` when a page must
  be silent in both nav and Fuse search.

## Project Structure

```
vite.config.ts           # Vite + docsPlugin
redirects.ts             # Redirect inventory → dist/nginx-redirects.conf
plugins/                 # docs-renderer build plugins (docs, redirects, routes, demos)
scripts/prerender.mjs    # Static HTML prerender
docker/coolify-nginx.conf  # Paste into Coolify Custom Nginx (301s + static)
docs/                    # Markdown content (one top-level dir per category)
src/                     # React app shell, demos registry, apps (splitter)
public/                  # Static assets (favicon, images, llms.txt, …)
blog/                    # Blog posts kept in repo; routes redirect to /
docs-renderer.VENDOR.md  # Engine provenance
```

## Key Configuration Details

- **Slug lock:** frontmatter `slug` sets the public URL; duplicate routes fail the build.
- **Redirects:** edit `redirects.ts` only. Build validates and emits nginx 301 fragment.
- **Client redirects are not enough** — production Coolify uses nginx 301s.
- **Apps / splitter:** currently Markdown pages at `/apps/` and `/apps/splitter/`
  that hydrate `AppsIndex` / `SplitterApp` demo islands (LN-16 may move these to
  dedicated TypeScript pages outside `docs/`).
- **Umami:** `src/umami.ts` (prod host only; GPC/DNT; exclude query/hash).
- **Algolia removed** at cutover — Fuse.js search only. The index is built at
  Vite build time (`plugins/docs.ts` + `plugins/search-chunk.ts`): h2/h3
  section chunks hard-capped at `SEARCH_TEXT_MAX` (600), empty
  `section`/`breadcrumb` omitted. The palette lazy-loads
  `/search-index.json` (prefetch on search-trigger hover/focus) and highlights
  snippets from Fuse `includeMatches`.

## Common Tasks for Agents

### Adding a new doc page

1. Create a `.md` file under the appropriate `docs/` subdirectory
2. Add frontmatter with at least `title` and `description`
3. Set `slug:` when the public URL must differ from the filesystem path
4. Set `order:` if sibling ordering matters
5. Run `pnpm build`

### Adding an interactive demo

1. Add the React component under `src/demos/`
2. Register the name in `src/demos/names.ts` and loader in `src/demos/registry.ts`
3. Embed with a sole paragraph: `{{demo:YourDemoName}}`
4. Run `pnpm build`

### Adding a redirect

1. Append `{ from, to }` in `redirects.ts` (trailing slashes optional; build strips them)
2. Run `pnpm build` (fails on duplicate/shadow/missing target)

### Updating the changelog

1. Edit the root `CHANGELOG.md` (canonical release history)
2. `docs/changelog.md` is a symlink to it, so there is no second copy to update

### Moving or renaming a doc

1. Move/rename the file
2. Keep or update `slug:` so the public URL stays stable
3. Add a redirect from any abandoned path
4. Update internal links
5. Run `pnpm build`

## Environment & Gotchas

- Node.js ^24 and pnpm 10.x required.
- `.npmrc` enforces `minimum-release-age` and `block-exotic-subdeps`; toolchain
  packages needed for docs-renderer may be listed in `minimum-release-age-exclude`.
- Lockfile is committed; commit it with dependency changes.
- Dev server: `pnpm start -- --host 0.0.0.0 --port 3000`
- Verification: `pnpm build` then spot-check `dist/` routes and `dist/nginx-redirects.conf`.
