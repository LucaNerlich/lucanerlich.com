# docs-renderer engine (vendored)

This site’s build pipeline is the [docs-renderer](https://github.com/LucaNerlich/docs-renderer) engine,
pinned to [docs-renderer#7](https://github.com/LucaNerlich/docs-renderer/pull/7)
(`cursor/thin-prerender-shell-cfce` @ `cee0844`) until that lands on `main`
(includes #6 on `main` @ `131fd9e`).

That pin adds:

- nginx SSI shared topbar/sidebar under `assets/chrome/` (pages use `<!--#include -->`)
- Coolify-facing nginx must keep `ssi on` for HTML (`docker/coolify-nginx.conf`)
- `vite preview` expands SSI via `plugins/ssi-preview.ts`
- search-index section text capped at 600 characters
- sharp dist image optimize (from #6)

Site-local on top of the engine: Umami SPA tracking, `SiteFooter`, imprint/privacy,
content, redirects, demos.

**Deploy:** prefer Coolify **static** publish of `dist/` with pasted
`docker/coolify-nginx.conf` (SSI + 301s). The app `Dockerfile` (`serve` :3000)
does not expand SSI — use it only if Coolify nginx is the edge that serves HTML.
