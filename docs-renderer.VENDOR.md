# docs-renderer engine (vendored)

This site’s build pipeline is the [docs-renderer](https://github.com/LucaNerlich/docs-renderer) engine,
vendored from branch `cursor/nested-folder-collapse-1991` at commit `d815d3f`
([#12](https://github.com/LucaNerlich/docs-renderer/pull/12): nested folders collapsed by
default; `docs-collapsed-folders-v2` storage key). Includes #10 (`expanded` opt-in +
Vite serve `page.html`), #7 SSI shared chrome, and #6 sharp + lighter client.

Re-pin to `main` after #12 merges.

Kept in sync manually for now (copy of `plugins/`, `scripts/prerender.mjs` + chrome SSI,
app shell under `src/`, `vite.config.ts`). Content, redirects, demos, Umami, and
`SiteFooter` live in this repo.

**Deploy:** Coolify **static** publish of `dist/` with pasted `docker/coolify-nginx.conf`
(`ssi on` for HTML + 301s). Node `serve` in the app Dockerfile does not expand SSI.
