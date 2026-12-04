# docs-renderer engine (vendored)

This site’s build pipeline is the [docs-renderer](https://github.com/LucaNerlich/docs-renderer) engine,
vendored from `main` at commit `4c1fd23` ([#10](https://github.com/LucaNerlich/docs-renderer/pull/10):
sidebar folders collapsed by default + `expanded` in `config.yaml`; Vite `serve`
keeps `page.html` in `virtual:docs` so local `pnpm start` is not empty). Includes
#7 SSI shared chrome (`assets/chrome/`), 600-char search text cap, and #6 sharp +
lighter client.

Kept in sync manually for now (copy of `plugins/`, `scripts/prerender.mjs` + chrome SSI,
app shell under `src/`, `vite.config.ts`). Content, redirects, demos, Umami, and
`SiteFooter` live in this repo.

**Deploy:** Coolify **static** publish of `dist/` with pasted `docker/coolify-nginx.conf`
(`ssi on` for HTML + 301s). Node `serve` in the app Dockerfile does not expand SSI.
