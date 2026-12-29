# docs-renderer engine (vendored)

This site’s build pipeline is the [docs-renderer](https://github.com/LucaNerlich/docs-renderer) engine,
vendored from commit `7d73543` ([#38](https://github.com/LucaNerlich/docs-renderer/pull/38):
simplified search, Mermaid export menus and build plugins) on top of `828ee53`
([#37](https://github.com/LucaNerlich/docs-renderer/pull/37):
keep raw HTML out of search snippets + search focus ring), `7e3fffe`
([#36](https://github.com/LucaNerlich/docs-renderer/pull/36): CSS design tokens + short scale),
`794e8a5` ([#35](https://github.com/LucaNerlich/docs-renderer/pull/35): breadcrumb home icon),
`4a44e09` ([#34](https://github.com/LucaNerlich/docs-renderer/pull/34): Pandoc/Obsidian `{#id}`
heading attributes) and `5fa3414` ([#33](https://github.com/LucaNerlich/docs-renderer/pull/33):
drop trailing slashes from canonical docs URLs). Previous pins: `828ee53` (#37), `7e3fffe` (#36), `794e8a5` (#35),
`4a44e09` (#34), `7b6f961` (#34 PR tip before #33 landed on `main`), `ce013f5` (#32), `e6cb6eb`
(#31), `c50a1b4` (#30), `9319947` (#29), `54d518a` (#12 + partial #23).

Includes (since `54d518a`):
[#14](https://github.com/LucaNerlich/docs-renderer/pull/14) Obsidian embeds/wiki/callouts + draft folders,
[#15](https://github.com/LucaNerlich/docs-renderer/pull/15) image lightbox + zoom variants,
[#16](https://github.com/LucaNerlich/docs-renderer/pull/16) / [#18](https://github.com/LucaNerlich/docs-renderer/pull/18) theme + folder colors,
[#19](https://github.com/LucaNerlich/docs-renderer/pull/19) fold folder index into folder links,
[#21](https://github.com/LucaNerlich/docs-renderer/pull/21) horizontal overflow,
[#22](https://github.com/LucaNerlich/docs-renderer/pull/22) mobile TOC,
[#23](https://github.com/LucaNerlich/docs-renderer/pull/23) mobile sidebar scroll,
[#24](https://github.com/LucaNerlich/docs-renderer/pull/24) search index quality,
[#25](https://github.com/LucaNerlich/docs-renderer/pull/25)–[#28](https://github.com/LucaNerlich/docs-renderer/pull/28) Mermaid export menus,
[#29](https://github.com/LucaNerlich/docs-renderer/pull/29) single-index folder page links,
[#30](https://github.com/LucaNerlich/docs-renderer/pull/30) / [#31](https://github.com/LucaNerlich/docs-renderer/pull/31) folder index breadcrumbs match the sidebar label,
[#32](https://github.com/LucaNerlich/docs-renderer/pull/32) sibling `*.md` artifacts + Accept / path Markdown negotiation,
[#33](https://github.com/LucaNerlich/docs-renderer/pull/33) canonical routes without trailing slash (`/` kept; `/page/` → 301 `/page`),
[#34](https://github.com/LucaNerlich/docs-renderer/pull/34) Pandoc/Obsidian `{#id}` heading attributes (strip from text/TOC, apply as HTML id),
[#35](https://github.com/LucaNerlich/docs-renderer/pull/35) root breadcrumb shows a home icon (site title stays `aria-label` / `title`),
[#36](https://github.com/LucaNerlich/docs-renderer/pull/36) CSS design tokens in `src/styles/tokens.css` with component styles on the short scale,
[#37](https://github.com/LucaNerlich/docs-renderer/pull/37) search snippets skip raw HTML (Mermaid figures, demo islands); search field uses one `--focus-ring`,
[#38](https://github.com/LucaNerlich/docs-renderer/pull/38) native search input, shared lazy loader, popover Mermaid export menus, single demo registry, TypeScript build scripts.

Site-specific (not from upstream): `SiteFooter`, Umami, demos/apps, redirects, content,
symlinked-Markdown support in `plugins/docs.ts` (`docs/changelog.md` → root `CHANGELOG.md`),
Pele architecture-beta icons (`peleArchitectureIcon` in Mermaid render + `.pele-icon` CSS),
and Coolify `docker/coolify-nginx.conf` assembly (`scripts/assemble-coolify-nginx.ts`) which
mirrors upstream `docker/nginx.conf` Markdown maps + trailing-slash canonicalize for the
paste-into-Coolify path.

Callouts now come from vendored `plugins/obsidian.ts` (local `plugins/callouts.ts` extract removed).

Kept in sync manually for now (copy of `plugins/`, `scripts/prerender.ts` + chrome SSI,
app shell under `src/`, `vite.config.ts`).

**Deploy:** Coolify **static** publish of `dist/` with pasted `docker/coolify-nginx.conf`
(`ssi on` for HTML + 301s + Markdown negotiation + `/page/` → `/page`). Redeploy after
pasting so maps and `*.md` locations are baked in. Node `serve` in the app Dockerfile does
not expand SSI.
