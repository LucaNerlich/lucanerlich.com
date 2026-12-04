# docs-renderer engine (vendored)

This site’s build pipeline is the [docs-renderer](https://github.com/LucaNerlich/docs-renderer) engine.

**Pins**

- `main` @ `2dabef5` — [#11](https://github.com/LucaNerlich/docs-renderer/pull/11) search overlay
  scrollbar gutter + content-column alignment (kept site `SiteFooter` / Umami)
- branch `cursor/nested-folder-collapse-1991` @ `d815d3f` —
  [#12](https://github.com/LucaNerlich/docs-renderer/pull/12) nested folder collapse +
  `docs-collapsed-folders-v2` (until #12 merges to main)

Also includes #10 (`expanded` + Vite serve `page.html`), #7 SSI chrome, #6 sharp.

Kept in sync manually for now (copy of `plugins/`, `scripts/prerender.mjs` + chrome SSI,
app shell under `src/`, `vite.config.ts`). Content, redirects, demos, Umami, and
`SiteFooter` live in this repo.

**Deploy:** Coolify **static** publish of `dist/` with pasted `docker/coolify-nginx.conf`
(`ssi on` for HTML + 301s). Node `serve` in the app Dockerfile does not expand SSI.
