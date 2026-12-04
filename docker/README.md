# Coolify + Docker

## Dockerfile = app only

`Dockerfile` builds the site and runs Node `serve` on **port 3000** (Coolify
healthcheck contract). It does **not** embed nginx or redirects.

## Nginx = Coolify (copy-paste)

HTTP **301** redirects and **SSI** (shared topbar/sidebar under
`/assets/chrome/`) live in Coolify’s nginx, not in the app image. Node
`serve` does not expand `<!--#include -->`.

1. Run `pnpm build` (emits `dist/nginx-redirects.conf`, chrome fragments, and
   regenerates `docker/coolify-nginx.conf` with `ssi on`).
2. Open Coolify → your application → **General**.
3. Enable **static site** (Nixpacks/Dockerfile “Is it a static site?” **or**
   Static build pack) with **Publish directory** `/dist`.
4. Paste the contents of **`docker/coolify-nginx.conf`** into
   **Custom Nginx Configuration** (must include SSI for HTML).
5. **Save** and **Redeploy** (a restart reuses the old image and will not
   apply a new nginx config).

### Files

| File | Role |
| --- | --- |
| `coolify-nginx.conf` | Full server block to paste into Coolify (`return 301` + SSI) |
| `nginx.conf` | Local/reference nginx with the same SSI + cache layout |

Edit redirects in root `redirects.ts` only — never hand-edit the generated
nginx fragment.
