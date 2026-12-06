# docs-renderer engine (vendored)

This site’s build pipeline is the [docs-renderer](https://github.com/LucaNerlich/docs-renderer) engine,
vendored from `main` at commit `54d518a` ([#12](https://github.com/LucaNerlich/docs-renderer/pull/12):
nested folders collapsed by default + `docs-collapsed-folders-v2`; includes
[#11](https://github.com/LucaNerlich/docs-renderer/pull/11) search overlay scrollbar/alignment,
#10 `expanded` + Vite serve `page.html`, #7 SSI chrome, #6 sharp).

Site-specific (not from upstream): `SiteFooter`, Umami, demos, redirects, content, and
symlinked-Markdown support in `plugins/docs.ts` (`docs/changelog.md` links to the root
`CHANGELOG.md`).

**Callouts:** `plugins/callouts.ts` (+ `.callout*` styles in `src/styles/markdown.css`)
ports the GitHub Alert / Obsidian `> [!type]` transformer from upstream
`plugins/obsidian.ts` (`remarkCallouts`) without pulling wiki-link / image-embed wiring
this vendor snapshot still lacks. Prefer syncing full `obsidian.ts` on the next vendor
bump and deleting the local extract.

**Upstream candidate:** mobile in-page TOC (`src/components/Toc.tsx` + `.toc-mobile*` in
`src/styles/app.css`). Below 1180px the desktop rail was `display: none` with no
replacement; this site ships a floating “On this page” control + bottom sheet. Prefer
landing the same UX in [docs-renderer](https://github.com/LucaNerlich/docs-renderer)
when syncing the vendor again.

Kept in sync manually for now (copy of `plugins/`, `scripts/prerender.mjs` + chrome SSI,
app shell under `src/`, `vite.config.ts`).

**Deploy:** Coolify **static** publish of `dist/` with pasted `docker/coolify-nginx.conf`
(`ssi on` for HTML + 301s). Node `serve` in the app Dockerfile does not expand SSI.
