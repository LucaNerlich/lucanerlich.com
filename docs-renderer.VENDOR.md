# docs-renderer engine (vendored)

This site’s build pipeline is the [docs-renderer](https://github.com/LucaNerlich/docs-renderer) engine,
vendored from `main` at commit `c933681` (slug overrides + nginx redirect emission + demo islands).

Kept in sync manually for now (copy of `plugins/`, `scripts/prerender.mjs`, app shell under `src/`,
`vite.config.ts`, `docker/`). Content, redirects, demos, and Docker port **3000** (Coolify) live in
this repo.
