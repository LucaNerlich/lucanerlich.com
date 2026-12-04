# lucanerlich.com

Technical documentation site built with [docs-renderer](https://github.com/LucaNerlich/docs-renderer)
(Vite + React 19 + build-time Markdown pipeline). See `docs-renderer.VENDOR.md` for engine provenance.

## Commands

```bash
pnpm install
pnpm start          # Vite dev server
pnpm build          # Typecheck, client build, SSR prerender, nginx redirects
pnpm preview        # Preview dist/
pnpm test           # Engine + redirects + splitter unit tests + demo contrast
```

## Docker / Coolify

**Dockerfile = app only.** Multi-stage build → Node `serve` on **port 3000**.

**Nginx = Coolify.** Paste `docker/coolify-nginx.conf` into Coolify → General →
**Custom Nginx Configuration** (static site, publish `/dist`), then redeploy.
That file includes every `return 301` from `redirects.ts`. Details:
`docker/README.md`.

```bash
pnpm build                 # also regenerates docker/coolify-nginx.conf
docker build -t lucanerlich.com .
docker run --rm -p 3000:3000 lucanerlich.com
```
