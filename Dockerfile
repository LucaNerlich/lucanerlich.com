# syntax=docker/dockerfile:1

# -------------------------
# 1) Build stage
# -------------------------
FROM node:24-alpine@sha256:06d7adf3e0ef61a13f1d28682726366f97a15aa1888c934d3ecec86c33918b53 AS builder

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME/bin:$PATH"
RUN corepack enable

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./

RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile

COPY . .

RUN pnpm build

# -------------------------
# 2) Runtime — nginx with Coolify-friendly port 3000
# Prefer HTTP 301s from the redirects.ts inventory (dist/nginx-redirects.conf).
# -------------------------
FROM nginx:stable-alpine

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
COPY --from=builder /app/dist/nginx-redirects.conf /etc/nginx/redirects.d/redirects.conf

# Coolify historically healthchecks :3000 with curl; keep that contract.
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD wget -qO- http://127.0.0.1:3000/ >/dev/null || exit 1
