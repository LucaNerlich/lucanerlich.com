# Coolify + Docker

## Dockerfile = app only

`Dockerfile` builds the site and runs Node `serve` on **port 3000** (Coolify
healthcheck contract). It does **not** embed nginx or redirects.

## Nginx = Coolify (copy-paste)

HTTP **301** redirects live in Coolify’s nginx, not in the app image.

1. Run `pnpm build` (emits `dist/nginx-redirects.conf` and regenerates
   `docker/coolify-nginx.conf`).
2. Open Coolify → your application → **General**.
3. Enable **static site** (Nixpacks/Dockerfile “Is it a static site?” **or**
   Static build pack) with **Publish directory** `/dist`.
4. Paste the contents of **`docker/coolify-nginx.conf`** into
   **Custom Nginx Configuration**.
5. **Save** and **Redeploy** (a restart reuses the old image and will not
   apply a new nginx config).

### Files

| File | Role |
| --- | --- |
| `coolify-nginx.conf` | Full server block to paste into Coolify (includes all `return 301` rules) |
| `nginx.conf` | Optional local reference (app image no longer uses it) |

Edit redirects in root `redirects.ts` only — never hand-edit the generated
nginx fragment.
