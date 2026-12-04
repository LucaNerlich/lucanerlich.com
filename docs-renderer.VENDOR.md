# docs-renderer engine (vendored)

This site’s build pipeline is the [docs-renderer](https://github.com/LucaNerlich/docs-renderer) engine,
vendored from `main` at commit `85b551a` ([#7](https://github.com/LucaNerlich/docs-renderer/pull/7):
SSI shared topbar/sidebar under `assets/chrome/`, 600-char search text cap;
includes #6 sharp image optimize + lighter client bundle).

Kept in sync manually for now (copy of `plugins/`, `scripts/prerender.mjs` + chrome SSI,
app shell under `src/`, `vite.config.ts`). Content, redirects, demos, Umami, and
`SiteFooter` live in this repo.

**Local patch (pending upstream):** Vite `serve` keeps page `html` in `virtual:docs`
so `localhost:5173` has article bodies (production client build still strips `html`;
prerender + `ensurePageHtml` supply it).

**Deploy:** Coolify **static** publish of `dist/` with pasted `docker/coolify-nginx.conf`
(`ssi on` for HTML + 301s). Node `serve` in the app Dockerfile does not expand SSI.
