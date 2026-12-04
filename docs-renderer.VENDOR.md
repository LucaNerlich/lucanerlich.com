# docs-renderer engine (vendored)

This site’s build pipeline is the [docs-renderer](https://github.com/LucaNerlich/docs-renderer) engine,
pinned to [docs-renderer#7](https://github.com/LucaNerlich/docs-renderer/pull/7)
(`cursor/thin-prerender-shell-cfce` @ `dae1902`) until that lands on `main`
(includes #6 on `main` @ `131fd9e`).

That pin adds on top of #6:

- client-only sidebar tree (prerender keeps aside chrome; nav hydrates after mount)
- search-index section text capped at 600 characters

Site-local on top of the engine: Umami SPA tracking, `SiteFooter`, imprint/privacy,
content, redirects, demos.

**Deploy split:** `Dockerfile` is the app (`serve` :3000). Coolify nginx is separate —
paste `docker/coolify-nginx.conf` into Custom Nginx Configuration for HTTP 301s.
