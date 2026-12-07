# docs-renderer engine (vendored)

This site’s build pipeline is the [docs-renderer](https://github.com/LucaNerlich/docs-renderer) engine,
vendored from `main` at commit `54d518a` ([#12](https://github.com/LucaNerlich/docs-renderer/pull/12):
nested folders collapsed by default + `docs-collapsed-folders-v2`; includes
[#11](https://github.com/LucaNerlich/docs-renderer/pull/11) search overlay scrollbar/alignment,
#10 `expanded` + Vite serve `page.html`, #7 SSI chrome, #6 sharp).

**Partial sync:** mobile sidebar drawer scrollport from upstream
[#23](https://github.com/LucaNerlich/docs-renderer/pull/23) / `6dff513` — `.sidebar` is a
flex column with `overflow: hidden` + `100dvh`; `.sidebar-nav` is the scrollport
(`overflow-y: auto`, `overscroll-behavior: contain`, `-webkit-overflow-scrolling: touch`);
`html` overflow lock also applies while the drawer is open (same path as search). Not a
full engine re-vendor.

Site-specific (not from upstream): `SiteFooter`, Umami, demos, redirects, content, and
symlinked-Markdown support in `plugins/docs.ts` (`docs/changelog.md` links to the root
`CHANGELOG.md`).

**Callouts:** `plugins/callouts.ts` (+ `.callout*` styles in `src/styles/markdown.css`)
ports the GitHub Alert / Obsidian `> [!type]` transformer from upstream
`plugins/obsidian.ts` (`remarkCallouts`) without pulling wiki-link / image-embed wiring
this vendor snapshot still lacks. Prefer syncing full `obsidian.ts` on the next vendor
bump and deleting the local extract.

**Upstream candidate:** mobile in-page TOC (`src/components/Toc.tsx` + `.toc-mobile*` in
`src/styles/app.css`). Below 1180px the desktop rail was `display: none` with no
replacement; this site ships a floating “On this page” control + bottom sheet. Prefer
landing the same UX in [docs-renderer](https://github.com/LucaNerlich/docs-renderer)
when syncing the vendor again.

**Upstream:** Mermaid multi-format export (`src/lib/mermaid-download.ts`, wired from
`Article` in `src/App.tsx`, styles on `.mermaid-download-bar` / `.mermaid-download` in
`src/styles/markdown.css`). Each Pele `.mermaid-diagram` figure gets one unified
export bar: PNG/SVG download, `.mmd` + **Copy Mermaid** when build-time source is
embedded (`script.mermaid-source`), plus copy-SVG/copy-PNG. Playground uses the same
helpers in a matching segmented export group. Export uses the **current** theme’s
`--pele-*` colors plus a solid `--pele-bg` fill for PNG. Controls append after the
SVG (normal flow) so Pele `enableZoom`’s `firstElementChild` lookup stays intact.
Ported to docs-renderer (`cursor/copy-mermaid-unified-export-9000`; prior
`cursor/mermaid-multi-export-77fa` / #25).

**Upstream:** search index quality (`plugins/search-chunk.ts`,
`SearchPalette` match snippets, Topbar prefetch + platform ⌘/Ctrl hint,
`search: false` frontmatter) ported to docs-renderer
([#24](https://github.com/LucaNerlich/docs-renderer/pull/24) —
branch `cursor/search-index-improvements-e43c`, matching site
[#1047](https://github.com/LucaNerlich/lucanerlich.com/pull/1047)).

Kept in sync manually for now (copy of `plugins/`, `scripts/prerender.mjs` + chrome SSI,
app shell under `src/`, `vite.config.ts`).

**Deploy:** Coolify **static** publish of `dist/` with pasted `docker/coolify-nginx.conf`
(`ssi on` for HTML + 301s). Node `serve` in the app Dockerfile does not expand SSI.
