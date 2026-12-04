---
title: "@aemvite - Migrate an AEM ui.frontend from Webpack to Vite"
description: A from-scratch guide to @aemvite, an open-source npm toolchain that replaces webpack, Babel, PostCSS, ESLint, and aem-clientlib-generator in an AEM Maven archetype ui.frontend with Vite, esbuild, and Sass - with a byte-identical clientlib output guarantee.
tags: [aem, vite, webpack, migration, javascript, typescript, frontend, open-source]
keywords:
  - aem vite
  - aem ui.frontend vite
  - aem webpack migration
  - aem clientlib generator replacement
  - aem maven archetype vite
  - vite plugin aem clientlib
  - aem-vite npm
sidebar_position: 7
order: 10
---

# @aemvite: Migrate an AEM `ui.frontend` from Webpack to Vite

[GitHub Repository](https://github.com/LucaNerlich/aem-vite)

Every AEM Maven archetype `ui.frontend` module ships the same frontend stack: webpack 5, Babel, `ts-loader`, `sass-loader` → `postcss-loader` → `css-loader` → `MiniCssExtractPlugin`, `glob-import-loader`, `eslint-webpack-plugin`, and `aem-clientlib-generator` gluing the whole thing into an AEM clientlib. It works, but it is 30+ `devDependencies` deep, slow to cold-start, and every one of those loaders is legacy machinery that the rest of the JS ecosystem has already moved past.

**`@aemvite`** is a small toolchain of six focused npm packages that lets you drop that entire stack and build the same clientlibs with **Vite + esbuild + Sass** instead - while keeping the emitted clientlib descriptors (`.content.xml`, `js.txt`, `css.txt`) **byte-identical** to the historical webpack output. AEM, the dispatcher, replication, Cloud Manager, and any downstream cache tooling that hashes those files keep working unchanged - only the build that produces them changes.

## Why leave webpack for Vite?

The archetype's `ui.frontend` isn't broken, but it is a lot of separately-versioned, single-purpose tooling chained together:

- **JS/TS goes through two transpilers.** `@babel/core` (plus two proposal plugins) and `ts-loader` both touch every file before webpack bundles it, and `tsconfig-paths-webpack-plugin` layers on top to resolve path aliases.
- **CSS goes through a four-stage pipeline.** `sass-loader` → `postcss-loader` (autoprefixer, cssnano) → `css-loader` → `MiniCssExtractPlugin`, each stage a separate Node package with its own config file and its own version to keep compatible with the others.
- **Minification is a third, separate concern.** `terser-webpack-plugin` for JS, `css-minimizer-webpack-plugin` for CSS - two more packages, two more places minify options can drift out of sync with each other.
- **Every build step is its own dependency to patch and audit.** Between Babel, ESLint, the loaders, and their transitive dependencies, that is 30+ `devDependencies` whose only job is to get from `.scss`/`.ts` source to a `dist/` folder - each one a potential source of a broken `npm install`, a `peerDependency` conflict, or a CVE that needs patching.
- **`webpack-dev-server` bundles before it can serve anything.** Cold starts and restarts pay the cost of resolving and bundling the whole dependency graph up front, even to serve a single changed file.

Vite collapses most of that chain into one tool: [esbuild](https://esbuild.github.io/) (written in Go) handles JS/TS transpilation and minification, Vite's Sass integration handles styles natively, and the dev server serves native ES modules on demand instead of bundling the entire app before the first request. Concretely, that means one tool instead of Babel + `ts-loader` + `terser-webpack-plugin` for JS, one tool instead of `sass-loader` → `postcss-loader` → `css-loader` → `MiniCssExtractPlugin` → `cssnano` for CSS, and a dev server that only compiles what a page actually requests.

This isn't free: `@aemvite` intentionally drops build-time linting (see [What changes, and what does not](#what-changes-and-what-does-not) below), and it does not attempt to replicate `aem-clientlib-generator`'s webpack Stats API integration - it replaces it with its own descriptor emitter instead. But for the JS bundling and CSS pipeline specifically, the trade is straightforward: fewer dependencies, one well-maintained toolchain instead of a dozen loaders, and a dev server that doesn't have to bundle before it can serve a single file.

### The dependency list, side by side

Numbers make the difference concrete. This is the *exact* `devDependencies` block from the OOTB archetype's `ui.frontend/package.json` - 35 packages, all needed just to turn `.scss`/`.ts` source into a `dist/` folder:

```json title="ui.frontend/package.json - BEFORE (35 devDependencies)"
{
  "devDependencies": {
    "@babel/core": "^7.0.0",
    "@babel/plugin-proposal-class-properties": "^7.3.3",
    "@babel/plugin-proposal-object-rest-spread": "^7.3.2",
    "@typescript-eslint/eslint-plugin": "^5.7.0",
    "@typescript-eslint/parser": "^5.7.0",
    "acorn": "^6.1.0",
    "aem-clientlib-generator": "^1.8.0",
    "aemsync": "^4.0.1",
    "autoprefixer": "^9.2.1",
    "browserslist": "^4.2.1",
    "chokidar-cli": "^3.0.0",
    "clean-webpack-plugin": "^3.0.0",
    "copy-webpack-plugin": "^10.1.0",
    "css-loader": "^6.5.1",
    "css-minimizer-webpack-plugin": "^3.2.0",
    "cssnano": "^5.0.12",
    "eslint": "^8.4.1",
    "eslint-webpack-plugin": "^3.1.1",
    "glob-import-loader": "^1.2.0",
    "html-webpack-plugin": "^5.5.0",
    "mini-css-extract-plugin": "^2.4.5",
    "postcss": "^8.2.15",
    "postcss-loader": "^3.0.0",
    "sass": "^1.45.0",
    "sass-loader": "^12.4.0",
    "source-map-loader": "^0.2.4",
    "style-loader": "^0.14.1",
    "terser-webpack-plugin": "^5.2.5",
    "ts-loader": "^9.2.6",
    "tsconfig-paths-webpack-plugin": "^3.2.0",
    "typescript": "^4.8.2",
    "webpack": "^5.76.0",
    "webpack-cli": "^4.9.1",
    "webpack-dev-server": "^4.6.0",
    "webpack-merge": "^5.8.0"
  }
}
```

And this is the *exact* `devDependencies` block from [`aemviteexample/ui.frontend`](https://github.com/LucaNerlich/aem-vite/tree/main/aemviteexample/ui.frontend) - a second reference project in the same repo, built specifically to show the minimal real-world footprint of a registry-installed `@aemvite` consumer (as opposed to the file-linked in-repo `aemvite/ui.frontend` used for the rest of this guide):

```json title="ui.frontend/package.json - AFTER (3 devDependencies)"
{
  "devDependencies": {
    "@aemvite/aem-config": "^0.11.0",
    "sass": "^1.101.0",
    "typescript": "^5.6.0"
  },
  "dependencies": {}
}
```

35 direct `devDependencies` become 3. `@aemvite/aem-config`'s own `package.json` declares the five `@aemvite/vite-plugin-*` packages as regular `dependencies` and `vite` / `esbuild` as `peerDependencies`, so `sass` and `typescript` are the only things this project needs to think about directly - everything else (Vite, esbuild, and all five plugin packages) installs transitively without a single extra line in `package.json`. (The `aemvite/ui.frontend` reference used for the step-by-step migration below ends up with 4 direct `devDependencies` instead of 3, because it also declares `vite` and `vitest` explicitly for its standalone dev server and test suite - see step 5.)

This post covers the architecture and a complete step-by-step migration of a stock AEM archetype `ui.frontend`. Every command and code snippet below is taken verbatim from [`aem-vite`](https://github.com/LucaNerlich/aem-vite) - the packages themselves, and the reference consumer modules `aemvite/ui.frontend` and `aemviteexample/ui.frontend` inside that same repo.

If you are new to AEM clientlibs themselves - categories, dependencies, embedding, the `.content.xml` descriptor - start with [Client Libraries](./client-libraries.md) (or the beginner-friendly [Client Libraries walkthrough](./beginners-guide/10-client-libraries.md)) first. This post assumes that background and focuses purely on swapping the build tooling behind an existing `ui.frontend` module.

:::info[Scope: classic AEM `ui.frontend`, not Edge Delivery Services]
This applies to AEM projects built on the classic Maven archetype (`ui.frontend` → `ui.apps` clientlibs) - AEM 6.5, AMS, or AEM as a Cloud Service run in "full stack" mode. If your site runs on [Edge Delivery Services](./edge-delivery/overview.md) instead, there is no `ui.frontend` module, no webpack, and no clientlibs to migrate - EDS blocks are plain JS/CSS served directly from a GitHub repo, so `@aemvite` does not apply there.
:::

## The packages

| Package | Replaces | Responsibility |
|---|---|---|
| [`@aemvite/aem-config`](https://www.npmjs.com/package/@aemvite/aem-config) | Split webpack entries + `clientlib.config.js` | Typed config helper (`defineAemConfig`), loader, per-clientlib build-options resolver, and the `aem-build` CLI orchestrator. |
| [`@aemvite/vite-plugin-aem-clientlib`](https://www.npmjs.com/package/@aemvite/vite-plugin-aem-clientlib) | `aem-clientlib-generator` | Emits AEM clientlib descriptors (`.content.xml`, `js.txt`, `css.txt`) **byte-for-byte** against a captured golden reference, plus the `js/` / `css/` / `resources/` layout. |
| [`@aemvite/vite-plugin-glob`](https://www.npmjs.com/package/@aemvite/vite-plugin-glob) | `glob-import-loader` (styles) | Expands `@import` / `@use` / `@forward` glob specifiers in `.scss`, `.sass`, and `.css` files with deterministic ordering. |
| [`@aemvite/vite-plugin-aem-resources`](https://www.npmjs.com/package/@aemvite/vite-plugin-aem-resources) | `copy-webpack-plugin` | Copies a clientlib `resources/` tree into the build output. No-ops on `.gitkeep`-only / empty source trees so they never materialize. |
| [`@aemvite/vite-plugin-aem-css-url-passthrough`](https://www.npmjs.com/package/@aemvite/vite-plugin-aem-css-url-passthrough) | `css-loader: { url: false }` | Rewrites `url(...)` in emitted clientlib CSS back to the canonical `../resources/<sub>/<file>` form. Opt-in via `cssUrlPassthrough` on `defineAemConfig`. |
| [`@aemvite/vite-plugin-aem-handlebars`](https://www.npmjs.com/package/@aemvite/vite-plugin-aem-handlebars) | `handlebars-loader` + Storybook stubs | Precompiles `.template.hbs` files via `handlebars/runtime` and stubs out Storybook stories / non-template `.hbs` partials. Opt-in via `handlebars` on `defineAemConfig`. |

You only ever install `@aemvite/aem-config` yourself - the five plugin packages install transitively as its dependencies.

## How they fit together

```text
                    aem.config.ts
                          │
                          ▼
                ┌──────────────────┐
                │ @aemvite/        │   (loadAemConfig + mergeDefaults
                │ aem-config       │    + resolveBuildOptions)
                └────────┬─────────┘
                         │ for each clientlib: vite build()
                         ▼
        ┌────────────────────────────────────┐
        │  Vite (esbuild + Sass)             │
        │                                    │
        │  plugins:                          │
        │   • @aemvite/vite-plugin-glob      │  ← expand SCSS/CSS globs
        │   • @aemvite/vite-plugin-aem-      │  ← copy resources/
        │     resources                      │
        │   • @aemvite/vite-plugin-aem-      │  ← rewrite url() to ../resources
        │     css-url-passthrough  (opt-in)  │
        │   • @aemvite/vite-plugin-aem-      │  ← precompile .template.hbs +
        │     handlebars          (opt-in)   │    stub Storybook / partials
        └────────────────┬───────────────────┘
                         │ js/css assets per clientlib
                         ▼
            ┌──────────────────────────────┐
            │ @aemvite/vite-plugin-aem-    │  emits:
            │ clientlib  (emitClientlibs)  │   .content.xml
            │                              │   js.txt / css.txt
            └──────────────┬───────────────┘   js/, css/, resources/
                           ▼
                    ui.apps/.../clientlibs/
                      clientlib-<name>/...
```

`@aemvite/aem-config` is the entry point. You author your clientlibs in a typed `aem.config.ts` (or `.mjs`), run `aem-build`, and the orchestrator drives one Vite library build per entry, automatically wiring the glob plugin (SCSS/CSS glob expansion) and the resources plugin (resources copy). `@aemvite/vite-plugin-aem-clientlib` then writes the descriptor files and lays out `js/`, `css/`, and `resources/` - byte-identical to the AEM archetype.

## What changes, and what does not

| | Before (archetype) | After (`@aemvite`) |
|---|---|---|
| JS bundler | webpack 5 + `ts-loader` + `webpack-cli` | Vite 8 + esbuild |
| CSS pipeline | `sass-loader` → `postcss-loader` (autoprefixer / cssnano) → `css-loader` → `MiniCssExtractPlugin` | Sass (Vite-native) + esbuild minify |
| SCSS glob imports | `glob-import-loader` | `@aemvite/vite-plugin-glob` |
| JS glob imports | `glob-import-loader` | Vite-native `import.meta.glob` |
| Resources copy | `copy-webpack-plugin` | `@aemvite/vite-plugin-aem-resources` |
| Clientlib descriptors | `aem-clientlib-generator` driven by `clientlib.config.js` | `@aemvite/vite-plugin-aem-clientlib` driven by `aem.config.mjs` |
| Lint at build time | `eslint-webpack-plugin` (+ `@typescript-eslint/*`) | none (intentionally removed; add ESLint back later as a standalone script if you want) |
| Dev server | `webpack-dev-server` | `vite` (optional `npm start`) |
| Babel | `@babel/core` + plugins | gone - esbuild handles modern JS/TS directly |
| Build orchestrator | `webpack --config ./webpack.{dev,prod}.js && clientlib --verbose` | `aem-build` CLI (in `@aemvite/aem-config`) |

What does **not** change:

- The clientlib descriptors (`.content.xml`, `js.txt`, `css.txt`) are emitted byte-identical to the historical archetype output.
- `ui.frontend/pom.xml` is untouched. `frontend-maven-plugin` still runs `npm ci` and `npm run prod` during `generate-resources`; only the npm scripts behind those names swap from webpack to `aem-build`.
- `ui.apps` is untouched - the emitter writes into the same `clientLibRoot` the archetype already uses (`ui.apps/src/main/content/jcr_root/apps/<project>/clientlibs/`).
- The `src/main/webpack/` source layout is preserved. You do not have to move files (the folder is still called `webpack/` in the reference project even after migration).
- You install `@aemvite` from the public npm registry - the monorepo is only the source of truth for the packages.

## The byte-identical descriptor guarantee

This is the property that makes the migration low-risk. `@aemvite/vite-plugin-aem-clientlib` reproduces the AEM archetype's clientlib descriptors byte-for-byte:

- Namespaces and attribute order locked: `categories → dependencies → cssProcessor → jsProcessor → allowProxy`.
- `dependencies` is omitted entirely when empty.
- `js.txt` / `css.txt` use the `#base=<bucket>\n\n<file>\n…` format with no trailing newline.
- Trailing newlines, encoding, and whitespace match a captured golden fixture, asserted with `Buffer.equals()` in the package's own unit tests.

Because of this, dispatcher invalidation paths, Cloud Manager packagers, and any downstream tooling that hashes or diffs clientlib descriptors keep working without coordination. Note what is explicitly **not** covered: the JS/CSS bundle *content* itself is not asserted byte-identical, because esbuild and webpack legitimately produce different bytes for the same source. Only the descriptors and the on-disk folder layout carry the guarantee.

## Requirements

- **Node.js:** `^20.19.0 || ^22.18.0 || >=24.11.0`. The packages are built with [Vite+](https://viteplus.dev), which tightens this range - notably, it drops the `22.12.0`-`22.17.x` band that Vite 8 alone still accepted. `frontend-maven-plugin`'s pinned `<nodeVersion>` (see step 12) needs to satisfy this too.
- **Vite:** `^8` (peer dependency of `@aemvite/aem-config`).
- **Sass:** required only when consuming `.scss`/`.sass` sources; not declared as a peer because plain CSS works without it.

## Quick start

A minimal `aem.config.ts`:

```ts
import { defineAemConfig } from "@aemvite/aem-config";

export default defineAemConfig({
  clientLibRoot: "../ui.apps/src/main/content/jcr_root/apps/<project>/clientlibs",
  clientlibs: [
    {
      name: "site",
      entry: "src/main.ts",
      categories: ["myproject.site"],
      dependencies: ["myproject.dependencies"],
    },
  ],
});
```

And the matching `package.json` script:

```json
{
  "scripts": {
    "build": "aem-build --mode production --config aem.config.ts"
  }
}
```

That is the entire API surface for the common case: describe your clientlibs as data, run `aem-build`.

## Migrating a real archetype `ui.frontend`

The rest of this post walks through converting an actual AEM Maven archetype `ui.frontend` - the same conversion done in [`aemvite/ui.frontend`](https://github.com/LucaNerlich/aem-vite/tree/main/aemvite/ui.frontend) inside the repo, which is the reference consumer for the package set.

### 1. Prerequisites

- **Node.js** `^20.19.0 || ^22.18.0 || >=24.11.0`. Older Node only gets an `EBADENGINE` warning from `npm install`, then `frontend-maven-plugin` builds fail with `SyntaxError: ... styleText`.
- **npm** (Yarn / pnpm work too, but `frontend-maven-plugin` defaults to npm).
- **An AEM Maven multi-module project** with a `ui.frontend/` module that feeds compiled assets into `ui.apps/` clientlibs - i.e. the standard AEM archetype layout.
- **`frontend-maven-plugin`** in `ui.frontend/pom.xml` running `npm ci` then `npm run prod` during `generate-resources`. Maven does not need to change when you migrate; only the npm scripts behind `run prod` / `run dev` swap from webpack to `aem-build`.

### 2. The OOTB before-state

This is exactly what the stock AEM archetype ships in `ui.frontend/package.json`:

```jsonc
// BEFORE
{
  "name": "aem-maven-archetype",
  "version": "1.0.0",
  "description": "Generates an AEM Frontend project with Webpack",
  "private": true,
  "main": "src/main/webpack/site/main.ts",
  "scripts": {
    "dev":        "webpack --env dev --config ./webpack.dev.js && clientlib --verbose",
    "prod":       "webpack --config ./webpack.prod.js && clientlib --verbose",
    "start":      "webpack-dev-server --open --config ./webpack.dev.js",
    "sync":       "aemsync -d -p ../ui.apps/src/main/content",
    "chokidar":   "chokidar -c \"clientlib\" ./dist",
    "aemsyncro":  "aemsync -w ../ui.apps/src/main/content",
    "watch":      "npm-run-all --parallel start chokidar aemsyncro"
  },
  "devDependencies": {
    "@babel/core":                         "^7.0.0",
    "@babel/plugin-proposal-class-properties":   "^7.3.3",
    "@babel/plugin-proposal-object-rest-spread": "^7.3.2",
    "@typescript-eslint/eslint-plugin":    "^5.7.0",
    "@typescript-eslint/parser":           "^5.7.0",
    "acorn":                               "^6.1.0",
    "aem-clientlib-generator":             "^1.8.0",
    "aemsync":                             "^4.0.1",
    "autoprefixer":                        "^9.2.1",
    "browserslist":                        "^4.2.1",
    "chokidar-cli":                        "^3.0.0",
    "clean-webpack-plugin":                "^3.0.0",
    "copy-webpack-plugin":                 "^10.1.0",
    "css-loader":                          "^6.5.1",
    "css-minimizer-webpack-plugin":        "^3.2.0",
    "cssnano":                             "^5.0.12",
    "eslint":                              "^8.4.1",
    "eslint-webpack-plugin":               "^3.1.1",
    "glob-import-loader":                  "^1.2.0",
    "html-webpack-plugin":                 "^5.5.0",
    "mini-css-extract-plugin":             "^2.4.5",
    "postcss":                             "^8.2.15",
    "postcss-loader":                      "^3.0.0",
    "sass":                                "^1.45.0",
    "sass-loader":                         "^12.4.0",
    "source-map-loader":                   "^0.2.4",
    "style-loader":                        "^0.14.1",
    "terser-webpack-plugin":               "^5.2.5",
    "ts-loader":                           "^9.2.6",
    "tsconfig-paths-webpack-plugin":       "^3.2.0",
    "typescript":                          "^4.8.2",
    "webpack":                             "^5.76.0",
    "webpack-cli":                         "^4.9.1",
    "webpack-dev-server":                  "^4.6.0",
    "webpack-merge":                       "^5.8.0"
  }
}
```

And the OOTB `pom.xml` wiring stays exactly like this - it is not touched by the migration:

```xml
<plugin>
  <groupId>com.github.eirslett</groupId>
  <artifactId>frontend-maven-plugin</artifactId>
  <executions>
    <execution>
      <id>npm run prod</id>
      <phase>generate-resources</phase>
      <goals><goal>npm</goal></goals>
      <configuration><arguments>run prod</arguments></configuration>
    </execution>
  </executions>
</plugin>
<!-- and, under <profile id="fedDev">, the same plugin running `run dev` -->
```

Maven only knows `npm run prod` / `npm run dev`. As long as those scripts exist in `package.json`, Maven does not care which JS toolchain runs inside.

### 3. Before / after file map

| OOTB file | Action | Replacement / notes |
|---|---|---|
| `webpack.common.js` | **delete** | Shared config now lives in `aem.config.mjs`. |
| `webpack.dev.js` | **delete** | `aem-build --mode dev` (dev baseline: no minify, inline sourcemap). |
| `webpack.prod.js` | **delete** | `aem-build --mode prod` (prod baseline: esbuild minify, no sourcemap). |
| `clientlib.config.js` | **delete** | Clientlibs declared in `aem.config.mjs`; descriptors emitted by `@aemvite/vite-plugin-aem-clientlib`. |
| `.babelrc` | **delete** | esbuild transpiles modern JS/TS directly. |
| `.eslintrc.js` / `.eslintignore` | **delete** | Build-time lint removed. Add ESLint back later as a standalone script if you want. |
| `tsconfig.json` | **keep** | Vite/esbuild and your IDE still consume it. |
| `assembly.xml` / `pom.xml` | **keep** | Maven assembly is unchanged; `frontend-maven-plugin` still runs `npm run prod` / `npm run dev`. |
| `package.json` | **edit** | Rewrite `scripts` and `devDependencies`. |
| `package-lock.json` | **regenerate** | Run `rm package-lock.json && npm install` after editing `package.json`. |
| `src/main/webpack/site/main.ts` | **edit** | Swap `glob-import-loader`-style imports for Vite-native `import.meta.glob`. |
| `src/main/webpack/**/*.scss` | **keep** | Same Sass authoring; SCSS globs are handled by `@aemvite/vite-plugin-glob`. |
| `src/main/webpack/resources/` | **keep** | `@aemvite/vite-plugin-aem-resources` copies it into `clientlib-site/resources/`. Trees with only `.gitkeep` placeholders are no-ops. |

New files added by the migration: `aem.config.mjs` (replaces `clientlib.config.js` + webpack entries) and, only if you want a standalone dev server, `vite.config.mjs`.

### 4. Uninstall the webpack stack

Run this inside `ui.frontend/` (the module that owns `package.json`):

```sh
npm uninstall \
  @babel/core @babel/plugin-proposal-class-properties @babel/plugin-proposal-object-rest-spread \
  @typescript-eslint/eslint-plugin @typescript-eslint/parser \
  acorn aem-clientlib-generator autoprefixer browserslist \
  chokidar-cli clean-webpack-plugin copy-webpack-plugin \
  css-loader css-minimizer-webpack-plugin cssnano \
  eslint eslint-webpack-plugin glob-import-loader \
  html-webpack-plugin mini-css-extract-plugin \
  postcss postcss-loader \
  sass-loader source-map-loader style-loader \
  terser-webpack-plugin ts-loader tsconfig-paths-webpack-plugin \
  webpack webpack-cli webpack-dev-server webpack-merge
```

Keep `typescript` and `sass` if you still use them - both are independent of the build toolchain.

`aemsync` is optional: the archetype ships it for the legacy watch/sync scripts, and the new build does not depend on it. Keep it only if you want to retain `aemsync`-driven live sync into AEM.

### 5. Install `@aemvite`

```sh
# Single entry point - pulls in the plugin packages
# (vite-plugin-aem-clientlib, vite-plugin-glob, vite-plugin-aem-resources,
# vite-plugin-aem-css-url-passthrough / vite-plugin-aem-handlebars are optional
# extras) transitively. @aemvite/aem-config also declares `esbuild` as a peer
# dependency (range ^0.28), so npm 7+ and pnpm 8+ auto-install it.
# Yarn classic users must add it manually: npm install --save-dev esbuild@^0.28.0
npm install --save-dev @aemvite/aem-config

# Required peer - declare this one yourself.
npm install --save-dev vite@^8

# Only if any clientlib entry imports .scss/.sass - plain CSS doesn't need it.
npm install --save-dev sass

# Optional: keep vitest if you had tests, or add it now.
npm install --save-dev vitest
```

The final `devDependencies` block of a published-package consumer ends up this small:

```jsonc
// AFTER: ui.frontend/package.json
{
  "type": "module",
  "scripts": {
    "dev":  "aem-build --mode dev  --config aem.config.mjs",
    "prod": "aem-build --mode prod --config aem.config.mjs",
    "test": "vitest run"
  },
  "devDependencies": {
    "@aemvite/aem-config": "^0.11.0",
    "sass":                "^1.77.0",
    "vite":                "^8.1.0",
    "vitest":              "^4.1.9"
    // esbuild is auto-installed as a peer dep of @aemvite/aem-config
    // (npm 7+ / pnpm 8+). Add it explicitly only on yarn classic.
    // Optional: "aemsync": "^5.2.1" if you want aemsync-driven sync/watch.
  }
}
```

The net dependency reduction in this reference migration is **35 removed → 4 added** (`@aemvite/aem-config` + `vite`, transitively pulling the plugin packages), with `sass`, `aemsync`, and `vitest` unchanged. See [The dependency list, side by side](#the-dependency-list-side-by-side) above for an even leaner 35 → 3 comparison using the `aemviteexample` reference project.

Important: add `"type": "module"` to `package.json`. The `aem-build` CLI loads `aem.config.mjs` as native ESM.

### 6. Create `aem.config.mjs`

This file replaces `clientlib.config.js` and the webpack entry definitions. This is the actual `aem.config.mjs` from the reference project's `aemvite/ui.frontend`:

```js
// aem.config.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineAemConfig } from '@aemvite/aem-config';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Build options are layered: mode baseline → global `build` → per-clientlib
// `build`. With no overrides, production resolves to esbuild minify (JS+CSS)
// and no sourcemap - matching the historical webpack output and the captured
// golden descriptors. The values below explicitly pin that production-equivalent
// behavior and demonstrate the per-clientlib override on `clientlib-site`.
export default defineAemConfig({
  clientLibRoot: path.resolve(
    __dirname,
    '../ui.apps/src/main/content/jcr_root/apps/aemvite/clientlibs',
  ),
  build: {
    target: 'es2025',
  },
  clientlibs: [
    {
      name: 'dependencies',
      entry: '',
      categories: ['aemvite.dependencies'],
    },
    {
      name: 'site',
      entry: 'src/main/webpack/site/main.ts',
      categories: ['aemvite.site'],
      dependencies: ['aemvite.dependencies'],
      resources: ['src/main/webpack/resources'],
      // Per-clientlib override: explicitly request prod-style minify for JS and
      // CSS with no sourcemap. Flip `minify` or `sourcemap` here to change just
      // this clientlib's output without touching the global block.
      build: {
        minify: { js: true, css: true },
        sourcemap: false,
      },
    },
  ],
});
```

A `dependencies` clientlib with `entry: ''` is descriptor-only: `aem-build` skips the Vite build for it but still emits its `.content.xml` / `js.txt` / `css.txt`. This is the exact pattern the archetype has always used for a shared "umbrella" category other clientlibs depend on.

### 7. `AemConfig` and `AemClientlib` field reference

The full config surface, straight from the `@aemvite/aem-config` README:

**`AemConfig`**

| Field | Type | Default | Notes |
|---|---|---|---|
| `clientLibRoot` | `string` | - | Output root for emitted `clientlib-<name>/` folders. Absolute or relative to the config file. |
| `clientlibs` | `AemClientlib[]` | - | One entry per clientlib folder. |
| `defaults` | `Partial<AemClientlib>` | `{}` | Per-clientlib defaults merged into every entry (per-clientlib values win). |
| `build` | `BuildOptions` | `{}` | Global build overrides; layered under per-clientlib `build`. |
| `plugins` | `PluginOption \| PluginOption[]` | _(none)_ | Extra Vite plugins injected into every clientlib build. |
| `vite` | `UserConfig` | _(none)_ | Deep Vite config merged (via `mergeConfig`) into every clientlib build. |

**`AemClientlib`**

| Field | Type | Default | Notes |
|---|---|---|---|
| `name` | `string` | - | Clientlib folder name (e.g. `"site"` → `clientlib-site`). |
| `entry` | `string` | - | Entry source file. Empty string is allowed for descriptor-only clientlibs. |
| `categories` | `readonly string[]` | - | AEM `categories="[...]"`. Required, non-empty. |
| `dependencies` | `readonly string[]` | _(omitted)_ | AEM `dependencies="[...]"`. Omitted from `.content.xml` when empty/undefined. |
| `embed` | `readonly string[]` | _(none)_ | Embedded clientlib categories. |
| `resources` | `readonly string[]` | _(none)_ | Resource directories to copy into the clientlib's `resources/` folder. |
| `allowProxy` | `boolean` | `true` | `allowProxy="{Boolean}…"`. |
| `serializationFormat` | `"xml"` | `"xml"` | `.content.xml` serialization format. |
| `cssProcessor` | `readonly string[]` | `["default:none","min:none"]` | AEM CSS processor directives. |
| `jsProcessor` | `readonly string[]` | `["default:none","min:none"]` | AEM JS processor directives. |
| `build` | `BuildOptions` | `{}` | Per-clientlib build overrides; layered over `AemConfig.build`. |
| `plugins` | `PluginOption \| PluginOption[]` | _(inherits global)_ | Extra Vite plugins for this clientlib only. |
| `vite` | `UserConfig` | _(inherits global)_ | Per-clientlib deep Vite config override. |

Array fields (`cssProcessor`, `jsProcessor`, `dependencies`, `embed`, `categories`, `resources`) are replaced wholesale rather than concatenated when defaults are merged.

### 7.1. Multiple clientlibs for multi-tenant setups

`clientlibs` is an array, so declaring more than one entry gives you one independent clientlib per entry - each runs as its own `vite build()` into the same `dist/`:

```ts
export default defineAemConfig({
  clientLibRoot: "../clientlibs",
  defaults: { allowProxy: true },
  clientlibs: [
    { name: "site", entry: "src/main.ts", categories: ["aemvite.site"] },
    { name: "admin", entry: "src/admin.ts", categories: ["aemvite.admin"] },
  ],
});
```

Each entry inherits `defaults`, then its own field values, then its own `build` overrides. This is exactly the shape a multi-tenant `ui.frontend` needs - one clientlib entry per brand/tenant, each with its own `entry`, `categories`, and `resources`, sharing the same `defaults` block. If you're setting up per-tenant theming, see [Multi-Tenancy UI Frontend Themes](./ui/multi-tenancy-support-ui-frontend.md#using-vite-instead-of-webpack) for the concept - `@aemvite` replaces the hand-rolled `vite.config.js` shown there with one declarative `clientlibs` entry per tenant, plus byte-identical descriptor emission for each.

### 8. Build options and mode baselines

```ts
type BuildOptions = {
  minify?: boolean | { js?: boolean; css?: boolean };
  sourcemap?: boolean | "inline" | "hidden";
  target?: string | string[];
};
```

Resolution is layered, lowest to highest precedence: **mode baseline → global `build` → per-clientlib `build`**. With no overrides anywhere, the resolved options match:

| Mode | JS minify | CSS minify | sourcemap | target |
|---|---|---|---|---|
| `development` | off | off | `"inline"` | `"es2015"` |
| `production` | on (esbuild) | on (esbuild) | off | `"es2015"` |

`minify` as a boolean toggles both JS and CSS; the object form overrides a single asset and lets the other fall through to the next layer - so `{ minify: { js: false } }` on a clientlib in production keeps CSS minification on while turning JS minification off for that clientlib only. Emitted descriptors (`.content.xml`, `js.txt`, `css.txt`) are unaffected by build options and stay byte-identical regardless of mode.

### 9. Replace the npm scripts

Old:

```jsonc
{
  "scripts": {
    "dev":  "webpack --env dev --config ./webpack.dev.js && clientlib --verbose",
    "prod": "webpack --config ./webpack.prod.js && clientlib --verbose",
    "start":"webpack-dev-server --open --config ./webpack.dev.js"
  }
}
```

New:

```jsonc
{
  "scripts": {
    "dev":   "aem-build --mode dev  --config aem.config.mjs",
    "prod":  "aem-build --mode prod --config aem.config.mjs",
    "start": "vite",
    "test":  "vitest run"
  }
}
```

`aem-build --mode dev` maps to the dev baseline (no minify, inline sourcemap); `aem-build --mode prod` maps to the prod baseline (esbuild minify on, no sourcemap). The CLI also accepts `--mode development` / `--mode production` and an `--out-dir` flag (staging dir, default `./dist`). `start` is optional - only define it if you actually run a standalone Vite dev server. If you kept `aemsync`:

```jsonc
"sync":  "aemsync -d -p ../ui.apps/src/main/content",
"watch": "aemsync -w ../ui.apps/src/main/content"
```

### 10. Update source entries: `import.meta.glob` replaces `glob-import-loader`

The archetype's `src/main/webpack/site/main.ts` uses `glob-import-loader` syntax for JS-side globbing. This is the actual `main.ts` from the migrated reference project:

```ts
// src/main/webpack/site/main.ts
// Stylesheets
import './main.scss';

// Eagerly import sibling/child modules for side-effects.
// Vite's import.meta.glob replaces webpack's glob-import-loader.
// import.meta.glob does not include the calling module.
import.meta.glob('./**/*.js', { eager: true });
import.meta.glob('./**/*.ts', { eager: true });
import.meta.glob('../components/**/*.js', { eager: true });
```

**SCSS globs do not change.** `@aemvite/vite-plugin-glob` rewrites `@import` / `@use` / `@forward` glob specifiers before Sass and esbuild see them, so the archetype's `main.scss` works as-is. This is the actual file:

```scss
// src/main/webpack/site/main.scss - unchanged
@import 'variables';
@import 'base';
@import '../components/**/*.scss';   // expanded by @aemvite/vite-plugin-glob
@import './styles/*.scss';           // expanded too
```

Non-glob `@import 'variables';` is preserved verbatim - Sass resolves it. Under the hood, `@aemvite/vite-plugin-glob` finds `@`-rules whose specifier contains glob magic characters (`* ? [ ] { } ! ( )`), resolves them with [`tinyglobby`](https://github.com/SuperchupuDev/tinyglobby) relative to the source file's directory, sorts the matches lexicographically (fixed, not configurable), and rewrites the single `@`-rule into one `@`-rule per matched file - before Vite's CSS pipeline runs.

### 11. `resources/` handling

The archetype copied everything under `src/main/webpack/resources/` (fonts, images, etc.) into `dist/clientlib-site/` via `copy-webpack-plugin`. In the new build, the per-clientlib `resources: ['src/main/webpack/resources']` field in `aem.config.mjs` (see step 6) tells `@aemvite/vite-plugin-aem-resources` to copy the tree into `clientlib-site/resources/`.

If the tree contains only `.gitkeep` placeholders, the plugin is a no-op - no empty `resources/` directory is emitted, which keeps descriptors byte-identical to the archetype's historical output. This is exactly the layout the reference project ships:

```text
ui.frontend/src/main/webpack/resources/
├── fonts/.gitkeep
└── images/.gitkeep
```

Add at least one real file before you expect a `resources/` folder to appear in the output.

### 12. Maven: bump the pinned Node version

`ui.frontend/pom.xml` itself does not need to change - `frontend-maven-plugin` keeps running `npm run prod` / `npm run dev` exactly as before. But its `<nodeVersion>` almost certainly needs a bump: the AEM Maven archetype historically pins `v16.x`, and `@aemvite/*` declares `engines` `^20.19.0 || ^22.18.0 || >=24.11.0`. Find the `frontend-maven-plugin` `<configuration>` block (usually in the parent `pom.xml`, not `ui.frontend/pom.xml`) and update it:

```diff
 <plugin>
   <groupId>com.github.eirslett</groupId>
   <artifactId>frontend-maven-plugin</artifactId>
   <configuration>
-    <nodeVersion>v16.17.0</nodeVersion>
-    <npmVersion>8.15.0</npmVersion>
+    <nodeVersion>v24.11.0</nodeVersion>
+    <npmVersion>10.9.0</npmVersion>
   </configuration>
```

Older pins like `v22.12.0` (a common choice with plain Vite 8) no longer satisfy this range - the `22.12.0`-`22.17.x` band was dropped, so it has to be either `^22.18.0` or, as above, `>=24.11.0`.

Delete any locally cached `ui.frontend/node/` directory afterward so the new Node version downloads on the next Maven build, then sanity-check:

```sh
mvn -f ui.frontend/pom.xml -P fedDev generate-resources
```

### 13. Delete the now-unused config files, clean install, build

```sh
rm -f webpack.common.js webpack.dev.js webpack.prod.js \
      clientlib.config.js \
      .babelrc \
      .eslintrc.js .eslintignore

rm -rf node_modules package-lock.json
npm install
npm run prod
```

If `npm run prod` produces clientlib descriptors under `ui.apps/.../clientlibs/clientlib-{dependencies,site}/`, the migration is functionally done.

## Verifying byte-identical descriptor output

Before deleting your old build, capture a golden reference and diff against it:

```sh
# 1. On the pre-migration branch
npm run prod
cp -R ui.apps/src/main/content/jcr_root/apps/<project>/clientlibs \
      /tmp/golden-clientlibs

# 2. On the migration branch
npm run prod

# 3. Diff structure and descriptors
diff -r /tmp/golden-clientlibs \
        ui.apps/src/main/content/jcr_root/apps/<project>/clientlibs

shasum /tmp/golden-clientlibs/clientlib-site/.content.xml \
       ui.apps/.../clientlib-site/.content.xml
shasum /tmp/golden-clientlibs/clientlib-site/js.txt  ui.apps/.../clientlib-site/js.txt
shasum /tmp/golden-clientlibs/clientlib-site/css.txt ui.apps/.../clientlib-site/css.txt
```

`.content.xml`, `js.txt`, and `css.txt` must hash identically. Repeat with `npm run dev` - descriptors are mode-independent, so both builds must produce the same descriptor bytes. JS/CSS bundle *content* is intentionally not asserted byte-identical, since esbuild and webpack produce different bytes for the same source; only descriptors and the folder layout carry the guarantee.

## Sourcemaps

Setting `build.sourcemap: true` (or relying on the dev-mode baseline of `"inline"`) triggers an AEM-aware emit layout. External maps (`true` / `"hidden"`) land under the clientlib's `resources/` subtree so AEM can serve them as static files; `"inline"` skips that layout entirely because everything is embedded inside the `.js`.

What lands on disk for `build.sourcemap: true`:

```text
clientlib-<name>/
├── .content.xml
├── js.txt           ← lists <name>.js only - never the .map
├── css.txt          ← same
├── js/<name>.js     ← trailing comment rewritten to
│                       //# sourceMappingURL=clientlib-<name>/resources/sourcemaps/<name>.js.map
├── css/<name>.css   ← /*# sourceMappingURL=… */ when CSS sourcemaps are on
└── resources/
    └── sourcemaps/
        ├── <name>.js.map
        └── <name>.css.map
```

`js.txt` and `css.txt` remain byte-identical - `.map` files are never listed. There are three concrete reasons for this exact placement, not just "it works":

1. **AEM's clientlib aggregator** concatenates everything in `js/` (and `css/`) into a single served bundle response. A `.map` placed directly in `js/` ends up spliced as JSON into the middle of your JavaScript - Chrome rejects it with *"sourcemap skipped"*.
2. **Sling URL decomposition.** `clientlib-<name>.js.map` requested at the proxy root resolves as `selectors=[js], extension=map` → 404. Nesting under `resources/sourcemaps/` produces an unambiguous resource path AEM serves verbatim.
3. **DevTools tree pollution.** Default Rollup `sources[]` entries look like `../../src/main/frontend/components/_helloworld.js`. DevTools tries to fetch those relative to the bundle URL (404), and Chrome's auto-ignore heuristic treats leading `../` as third-party. Rewriting `sources[]` to `aemvite://<clientlib>/<project-relative>` gives a clean, fetch-free, non-ignored Sources tree.

Once loaded, Chrome DevTools → Sources shows your original files under a virtual tree:

```text
aemvite://
└── <clientlib>/
    └── src/main/frontend/components/_helloworld.js   ← your original file,
                                                          served from the
                                                          sourcemap's embedded
                                                          sourcesContent
```

Set a breakpoint in `_helloworld.js` (or any other imported file) and it fires against the bundled `<name>.js` at runtime with original line/column accuracy.

`build.sourcemap: 'hidden'` writes the `.map` to the same path but omits the trailing `sourceMappingURL` comment, so the browser never requests it, though the file stays on disk for tools that find maps by convention.

## Optional: Handlebars templates

The OOTB AEM archetype does not ship Handlebars, so skip this unless your `ui.frontend` has `.template.hbs` files. `@aemvite/vite-plugin-aem-handlebars` precompiles those into JS functions that import `handlebars/runtime`, and stubs out Storybook stories / non-template `.hbs` partials so they never pollute the clientlib bundle. Install the peer:

```sh
npm install --save-dev handlebars
```

Then opt in from `aem.config.mjs`, globally or per clientlib:

```js
// aem.config.mjs (excerpt)
export default defineAemConfig({
  // Global: enable for every clientlib.
  handlebars: true,

  // OR fine-grained:
  // handlebars: {
  //   templateSuffix: '.template.hbs',
  //   ignore:  [/\.stories\.js$/, /[\\/]vendors[\\/]tabs\.js$/],
  //   runtime: 'handlebars/runtime', // override only if your project wraps it
  // },

  clientlibs: [
    {
      name: 'site',
      entry: 'src/main/webpack/site/main.ts',
      // Per-clientlib override wins over the global value.
      // handlebars: { ignore: [/[\\/]vendors[\\/]tabs\.js$/] },
    },
  ],
});
```

The plugin is lazy-loaded by `@aemvite/aem-config`: if no clientlib enables `handlebars`, neither the plugin nor the `handlebars` package is imported, so consumers without `.hbs` files never need to install it.

## Optional: framework plugins and deep Vite overrides

`AemConfig` and `AemClientlib` both accept optional `plugins` and `vite` fields, so you never need to write a custom build script to inject e.g. a framework plugin (React, Vue, Lit) or a `resolve.alias`:

```js
// aem.config.mjs
import { defineAemConfig } from '@aemvite/aem-config';
import myFrameworkPlugin from 'some-vite-plugin';

export default defineAemConfig({
  clientLibRoot: '../ui.apps/.../clientlibs',
  plugins: [myFrameworkPlugin()],          // runs for every clientlib
  vite: {
    resolve: { alias: { '@': '/src/main/webpack' } },
  },
  clientlibs: [
    {
      name: 'site',
      entry: 'src/main.ts',
      categories: ['myproject.site'],
      // Per-clientlib override, appended after the global plugins.
      plugins: [siteOnlyPlugin()],
      vite: { build: { cssCodeSplit: false } },
    },
  ],
});
```

Resolution order inside each Vite build: built-in `aemViteGlob()` first, then built-in `aemResources(...)` (when `resources` is set), then global `plugins`, then per-clientlib `plugins`, then global `vite` merged via `mergeConfig`, then per-clientlib `vite`.

## Standalone Vite dev server (optional)

If you want `npm start` to run a live-reloading dev server against a running AEM instance, add a `vite.config.mjs`. This is the actual one from the reference project:

```js
// vite.config.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { aemViteGlob } from '@aemvite/vite-plugin-glob';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: path.resolve(__dirname, 'src/main/webpack/static'),
  plugins: [aemViteGlob()],
  server: {
    proxy: {
      '/content': 'http://localhost:4502',
      '/etc.clientlibs': 'http://localhost:4502',
    },
  },
});
```

`aemViteGlob()` only needs to be wired in manually here - `aem-build` already wires it into every clientlib build automatically.

## Troubleshooting

- **`Error: Cannot find package 'esbuild'`** during `npm run prod`. `esbuild` is a peer dependency of `@aemvite/aem-config` (range `^0.28`), auto-installed by npm 7+ / pnpm 8+. Yarn classic (or pnpm with `auto-install-peers=false`) needs it added manually: `npm install --save-dev esbuild@^0.28.0`.
- **`Error: Cannot find package 'vite'`** during `npm run prod`. Install it explicitly: `npm install --save-dev vite@^8`.
- **`Unknown --mode 'release'` (or similar) from `aem-build`.** Only `dev`, `prod`, `development`, and `production` are accepted.
- **`SyntaxError: ... does not provide an export named 'styleText'`** or an `EBADENGINE` warning. Your Node doesn't satisfy `@aemvite/*`'s required range - bump to `^20.19.0 || ^22.18.0 || >=24.11.0` and, in a Maven build, bump `<nodeVersion>` in `frontend-maven-plugin` (see step 12). Note the `22.12.0`-`22.17.x` band is specifically excluded, even though it satisfied plain Vite 8's older range.
- **pnpm vs npm gotcha.** If Corepack and a parent repo's `"packageManager": "pnpm@…"` are in play, plain `npm` invocations can get silently rerouted through pnpm, which ignores npm's `-w` form. Prefix with `command npm` or `cd` into `ui.frontend/` first.
- **`clientlib-site/resources/` directory unexpectedly missing.** By design when the source `resources/` tree contains only `.gitkeep` placeholders. Add a real file and re-run.
- **CSS glob ordering changed.** `@aemvite/vite-plugin-glob` sorts matched files lexicographically and the order is not configurable; replace the glob with explicit `@import`s where order matters.
- **Maven works locally, fails in CI.** Confirm CI Node satisfies `^20.19.0 || ^22.18.0 || >=24.11.0` and that `frontend-maven-plugin`'s pinned Node version does too.

## Status and scope

At the time of writing:

- `@aemvite/aem-config` is `0.11.0` - a self-sufficient orchestrator with `plugins`/`vite` passthrough and all five plugin packages as transitive dependencies.
- `vite-plugin-aem-clientlib`, `vite-plugin-glob`, `vite-plugin-aem-resources`, `vite-plugin-aem-css-url-passthrough`, and `vite-plugin-aem-handlebars` are unified at `0.11.0`.
- `vite-plugin-aem-clientlib` asserts byte-identical descriptors against a captured golden reference via `Buffer.equals()`.
- The reference `aemvite/ui.frontend` module in the repo has been migrated and verified - `npm run prod` and `npm run dev` both produce identical clientlib output against the captured golden.
- Explicitly out of scope: build-time linting, SCSS-to-CSS source migration, and byte-level parity of minified JS/CSS *content* - only descriptors and folder structure carry the byte-identical guarantee.

Releases are published to npm via CI on every `v*` tag, using npm OIDC trusted publishing (no token or OTP needed) in dependency order: clientlib → glob → resources → css-url-passthrough → handlebars → aem-config.

## See also

- [Client Libraries](./client-libraries.md) - the clientlib concepts (categories, dependencies, embedding) this toolchain builds on top of
- [Client Libraries walkthrough (Beginner's Guide)](./beginners-guide/10-client-libraries.md) - start here if clientlibs themselves are new to you
- [Custom Component Guide - Frontend via ui.frontend](./custom-component.md#frontend-via-uifrontend-module) - the general webpack/Vite `ui.frontend` pattern this post migrates away from webpack
- [Multi-Tenancy UI Frontend Themes](./ui/multi-tenancy-support-ui-frontend.md) - multi-brand/multi-tenant `ui.frontend` setups, including a hand-rolled Vite config `@aemvite` can replace
- [Architecture](./architecture.md) - how clientlibs and the Sling request pipeline fit into the wider AEM architecture
- [AEM as a Cloud Service](./infrastructure/cloud-service.md) - relevant if the Node version bump in this guide needs to happen in a Cloud Manager pipeline
- [Dispatcher Configuration](./infrastructure/dispatcher-configuration.md) - why byte-identical clientlib descriptors matter for cache invalidation
- [Performance](./infrastructure/performance.md) - clientlib minification, aggregation, and delivery tuning beyond the build step
- [Testing](./infrastructure/testing.md) - where `vitest` (kept unchanged by this migration) fits into the wider AEM test strategy
- [Edge Delivery Services Overview](./edge-delivery/overview.md) - if you are not on the classic `ui.frontend`/clientlib model at all

## Links

- [GitHub repository](https://github.com/LucaNerlich/aem-vite)
- [`@aemvite/aem-config` on npm](https://www.npmjs.com/package/@aemvite/aem-config)
- [`@aemvite/vite-plugin-aem-clientlib` on npm](https://www.npmjs.com/package/@aemvite/vite-plugin-aem-clientlib)
- [`@aemvite/vite-plugin-glob` on npm](https://www.npmjs.com/package/@aemvite/vite-plugin-glob)
- [`@aemvite/vite-plugin-aem-resources` on npm](https://www.npmjs.com/package/@aemvite/vite-plugin-aem-resources)
- [`@aemvite/vite-plugin-aem-css-url-passthrough` on npm](https://www.npmjs.com/package/@aemvite/vite-plugin-aem-css-url-passthrough)
- [`@aemvite/vite-plugin-aem-handlebars` on npm](https://www.npmjs.com/package/@aemvite/vite-plugin-aem-handlebars)

Licensed [MIT](https://github.com/LucaNerlich/aem-vite/blob/main/LICENSE).
