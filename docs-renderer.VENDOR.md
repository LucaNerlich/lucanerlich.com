# docs-renderer engine (vendored)

This site’s build pipeline is the [docs-renderer](https://github.com/LucaNerlich/docs-renderer) engine,
vendored from `main` at commit `131fd9e` ([#6](https://github.com/LucaNerlich/docs-renderer/pull/6):
lighter prerender shell, client `pageMap` without HTML, lazy Spectrum/Fuse search,
optional sharp image optimize).

Kept in sync manually for now (copy of `plugins/`, `scripts/prerender.mjs`, app shell under `src/`,
`vite.config.ts`). Content, redirects, demos, Umami, and `SiteFooter` live in this repo.

**Deploy split:** `Dockerfile` is the app (`serve` :3000). Coolify nginx is separate —
paste `docker/coolify-nginx.conf` into Custom Nginx Configuration for HTTP 301s.
