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

Multi-stage build: Node builds static `dist/`, nginx serves on **port 3000** with
`return 301` rules from `redirects.ts` (`dist/nginx-redirects.conf`).

```bash
docker build -t lucanerlich.com .
docker run --rm -p 3000:3000 lucanerlich.com
```
