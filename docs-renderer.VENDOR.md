# docs-renderer engine (vendored)

This site’s build pipeline is the [docs-renderer](https://github.com/LucaNerlich/docs-renderer) engine,
vendored from `main` at commit `e6cb6eb` ([#31](https://github.com/LucaNerlich/docs-renderer/pull/31):
folder index breadcrumbs use the sidebar label). Previous pins: `c50a1b4` (#30), `9319947` (#29),
`54d518a` (#12 + partial #23).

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
[#30](https://github.com/LucaNerlich/docs-renderer/pull/30) / [#31](https://github.com/LucaNerlich/docs-renderer/pull/31) folder index breadcrumbs match the sidebar label.

Site-specific (not from upstream): `SiteFooter`, Umami, demos/apps, redirects, content,
symlinked-Markdown support in `plugins/docs.ts` (`docs/changelog.md` → root `CHANGELOG.md`),
and Pele architecture-beta icons (`peleArchitectureIcon` in Mermaid render + `.pele-icon` CSS).

Callouts now come from vendored `plugins/obsidian.ts` (local `plugins/callouts.ts` extract removed).

Kept in sync manually for now (copy of `plugins/`, `scripts/prerender.mjs` + chrome SSI,
app shell under `src/`, `vite.config.ts`).

**Deploy:** Coolify **static** publish of `dist/` with pasted `docker/coolify-nginx.conf`
(`ssi on` for HTML + 301s). Node `serve` in the app Dockerfile does not expand SSI.
