import { promises as fs } from 'node:fs'
import path from 'node:path'
import matter from 'gray-matter'
import GithubSlugger from 'github-slugger'
import { toString as mdastToString } from 'mdast-util-to-string'
import { render as renderMermaid } from 'pele'
import { peleArchitectureIcon } from '../src/lib/pele-architecture-icons.ts'
import rehypeHighlight from 'rehype-highlight'
import rehypeRaw from 'rehype-raw'
import rehypeSlug from 'rehype-slug'
import rehypeStringify from 'rehype-stringify'
import remarkGfm from 'remark-gfm'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import { unified } from 'unified'
import { visit } from 'unist-util-visit'
import { parse as parseYaml } from 'yaml'
import type { Element, Root as HastRoot } from 'hast'
import type { Code, Heading, Html, Nodes, Root } from 'mdast'
import type { Logger, Plugin } from 'vite'
import type {
  Breadcrumb,
  DocsPage,
  NavFolder,
  NavNode,
  SearchIndex,
  SearchItem,
  SiteConfig,
  TocHeading,
} from '../src/lib/content.ts'
import { redirects as siteRedirects } from '../redirects.ts'
import { knownDemoNames, remarkDemoShortcodes } from './demo-shortcode.ts'
import {
  ATTACHMENTS_FOLDER,
  DOCS_ASSET_DIR,
  createDocsAssets,
  createImageIndex,
  imageContentType,
  isImageFile,
  rehypeDocImages,
  type LightboxVariantSource,
} from './doc-images.ts'
import {
  applyHeadingIds,
  readHeadingId,
  remarkHeadingIds,
} from './heading-ids.ts'
import {
  createPageIndex,
  obsidianPlainText,
  remarkObsidian,
  type HeadingAnchor,
  type ObsidianContext,
} from './obsidian.ts'
import {
  createDistMarkdownMiddleware,
  createMarkdownMiddleware,
  createTrailingSlashRedirect,
  markdownArtifactPath,
} from './markdown-negotiate.ts'
import {
  OPTIMIZE_IMAGES_PLUGIN_NAME,
  renderLightboxVariant,
  type ImageOptimizeSettings,
  type OptimizeImagesApi,
} from './optimize-images.ts'
import {
  renderNginxRedirects,
  validateRedirects,
  type FlatRedirect,
} from './redirects.ts'
import { normalizeRoute, routeFromFilePath } from './routes.ts'
import {
  buildSearchItems,
  collectSearchChunks,
  compactSearchItem,
  SEARCH_CHUNK_HEADING_DEPTH,
  type SearchChunk,
} from './search-chunk.ts'
import {
  parseCssValue,
  parseThemeConfig,
  renderThemeCss,
  type ThemeConfig,
} from './theme.ts'

export { SEARCH_TEXT_MAX } from './search-chunk.ts'

type DocsLogger = Pick<Logger, 'warn'>

const VIRTUAL_ID = 'virtual:docs'
const RESOLVED_ID = '\0virtual:docs'
const THEME_VIRTUAL_ID = 'virtual:docs-theme.css'
const THEME_RESOLVED_ID = '\0virtual:docs-theme.css'

interface DocsPluginOptions {
  docsDir?: string
  siteTitle?: string
}

interface FolderConfig {
  title?: string
  description?: string
  order?: number
  draft?: boolean
  hidden?: boolean
  /** Sidebar starts expanded for this folder (default: collapsed). */
  expanded?: boolean
  /** Sidebar folder title color (CSS color). */
  color?: string
  /** Root config only: CSS color token overrides. */
  theme?: ThemeConfig
}

interface Frontmatter extends FolderConfig {
  slug?: string
  /** When false, page is omitted from search-index.json (nav still follows `hidden`). */
  search?: boolean
}

interface RawPage {
  absPath: string
  rel: string
  route: string
  segments: string[]
  folderSegments: string[]
  isIndex: boolean
  title: string
  description: string
  order: number
  draft: boolean
  hidden: boolean
  /** Defaults to true; false omits the page from the Fuse search index. */
  searchable: boolean
  body: string
  /** Full file contents (frontmatter + body) for Markdown content negotiation. */
  markdown: string
  anchors: HeadingAnchor[]
}

interface RenderedPage {
  raw: RawPage
  html: string
  headings: TocHeading[]
  chunks: SearchChunk[]
  description: string
}

interface BuiltDocs {
  site: SiteConfig
  nav: NavNode[]
  pageMap: Record<string, DocsPage>
  search: SearchItem[]
  redirects: FlatRedirect[]
  theme?: ThemeConfig
  /** Referenced docs images: output file name (`assets/docs/…`) → absolute source path. */
  assets: ReadonlyMap<string, string>
  /** Lightbox variants to encode: output file name → source and target size. */
  lightboxVariants: ReadonlyMap<string, LightboxVariantSource>
  /** Public route → full Markdown source for `*.md` / Accept negotiation. */
  markdownByRoute: Record<string, string>
}

type InternalFolder = {
  kind: 'folder'
  segments: string[]
  title: string
  order: number
  expanded: boolean
  color?: string
  children: InternalNavNode[]
}

type InternalNavNode = InternalFolder | { kind: 'page'; page: RawPage }

export function docsPlugin(options: DocsPluginOptions = {}): Plugin {
  let docsRoot = path.resolve(process.cwd(), 'docs')
  let logger: DocsLogger = { warn: (message) => console.warn(message) }
  let isSsr = false
  /** Keep page.html in virtual:docs for SSR and Vite serve; strip for prod client builds. */
  let includePageHtml = false
  let base = '/'
  /** Only set in builds with the image optimizer, which caps inline images. */
  let imageSettings: ImageOptimizeSettings | null = null
  let modelPromise: Promise<BuiltDocs> | null = null

  const getModel = () => {
    modelPromise ??= buildDocs(docsRoot, options, logger, base, imageSettings)
    return modelPromise
  }

  return {
    name: 'docs-renderer',
    enforce: 'pre',

    configResolved(config) {
      docsRoot = path.resolve(config.root, options.docsDir ?? 'docs')
      logger = config.logger
      isSsr = Boolean(config.build.ssr)
      includePageHtml = isSsr || config.command === 'serve'
      base = config.base
      const optimizer = config.plugins.find(
        (plugin) => plugin.name === OPTIMIZE_IMAGES_PLUGIN_NAME,
      ) as Plugin<OptimizeImagesApi> | undefined
      imageSettings = config.command === 'build' ? (optimizer?.api?.settings() ?? null) : null
    },

    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID
      if (id === THEME_VIRTUAL_ID) return THEME_RESOLVED_ID
      return null
    },

    async load(id) {
      if (id === THEME_RESOLVED_ID) {
        const model = await getModel()
        return renderThemeCss(model.theme)
      }
      if (id !== RESOLVED_ID) return null
      const model = await getModel()
      return serializeModel(model, includePageHtml)
    },

    configureServer(server) {
      server.watcher.add(docsRoot)

      let reloadTimer: NodeJS.Timeout | undefined
      const scheduleReload = (file: string) => {
        if (!isInside(docsRoot, file)) return
        modelPromise = null
        clearTimeout(reloadTimer)
        reloadTimer = setTimeout(() => {
          for (const id of [RESOLVED_ID, THEME_RESOLVED_ID]) {
            const mod = server.moduleGraph.getModuleById(id)
            if (mod) server.moduleGraph.invalidateModule(mod)
          }
          server.ws.send({ type: 'full-reload' })
        }, 50)
      }

      server.watcher.on('add', scheduleReload)
      server.watcher.on('change', scheduleReload)
      server.watcher.on('unlink', scheduleReload)

      const searchPath = `${server.config.base}search-index.json`.replace(/\/{2,}/g, '/')

      server.middlewares.use(createTrailingSlashRedirect())

      server.middlewares.use((req, res, next) => {
        const pathname = req.url?.split('?')[0]
        if (pathname !== searchPath) {
          next()
          return
        }

        getModel()
          .then((model) => {
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.setHeader('Cache-Control', 'no-store')
            res.end(JSON.stringify(searchIndex(model)))
          })
          .catch(next)
      })

      server.middlewares.use(
        createMarkdownMiddleware({
          base: server.config.base,
          getMarkdown: async (route) => {
            const model = await getModel()
            return model.markdownByRoute[route] ?? null
          },
        }),
      )

      const assetPrefix = `${server.config.base}${DOCS_ASSET_DIR}/`.replace(/\/{2,}/g, '/')

      // Only images referenced by rendered pages are in model.assets, so this
      // never exposes other files under (or outside) docs/.
      server.middlewares.use((req, res, next) => {
        const pathname = req.url?.split('?')[0]
        if (!pathname?.startsWith(assetPrefix)) {
          next()
          return
        }

        getModel()
          .then(async (model) => {
            const file = model.assets.get(`${DOCS_ASSET_DIR}/${pathname.slice(assetPrefix.length)}`)
            if (!file) {
              next()
              return
            }
            const body = await fs.readFile(file)
            res.setHeader('Content-Type', imageContentType(file))
            res.setHeader('Cache-Control', 'no-cache')
            res.end(body)
          })
          .catch(next)
      })
    },

    configurePreviewServer(server) {
      const distDir = path.resolve(server.config.root, server.config.build.outDir)
      server.middlewares.use(createTrailingSlashRedirect())
      server.middlewares.use(createDistMarkdownMiddleware(distDir, server.config.base))
    },

    generateBundle() {
      if (isSsr) return
      const emit = async (model: BuiltDocs) => {
        this.emitFile({
          type: 'asset',
          fileName: 'search-index.json',
          source: JSON.stringify(searchIndex(model)),
        })
        this.emitFile({
          type: 'asset',
          fileName: 'nginx-redirects.conf',
          source: renderNginxRedirects(model.redirects),
        })
        for (const [route, markdown] of Object.entries(model.markdownByRoute)) {
          this.emitFile({
            type: 'asset',
            fileName: markdownArtifactPath(route),
            source: markdown,
          })
        }
        for (const [fileName, file] of model.assets) {
          this.emitFile({ type: 'asset', fileName, source: await fs.readFile(file) })
        }
        for (const [fileName, { file, width, height, quality }] of model.lightboxVariants) {
          const source = await renderLightboxVariant(file, { width, height }, quality, logger)
          this.emitFile({ type: 'asset', fileName, source })
        }
      }
      return getModel().then(emit)
    },
  }

  function searchIndex(model: BuiltDocs): SearchIndex {
    return {
      version: 1,
      items: model.search.map(compactSearchItem),
    }
  }
}

function serializeModel(model: BuiltDocs, includePageHtml: boolean): string {
  const pageMap = includePageHtml
    ? model.pageMap
    : Object.fromEntries(
        Object.entries(model.pageMap).map(([route, page]) => {
          const { html: _html, ...meta } = page
          return [route, meta]
        }),
      )

  return [
    `export const site = ${JSON.stringify(model.site)};`,
    `export const nav = ${JSON.stringify(model.nav)};`,
    `export const pageMap = ${JSON.stringify(pageMap)};`,
  ].join('\n')
}

async function buildDocs(
  docsRoot: string,
  options: DocsPluginOptions,
  logger: DocsLogger,
  base: string,
  imageSettings: ImageOptimizeSettings | null,
): Promise<BuiltDocs> {
  const stat = await fs.stat(docsRoot).catch(() => null)
  if (!stat?.isDirectory()) {
    throw new Error(`[docs] Documentation directory not found: ${docsRoot}`)
  }

  const { folders, files, images, draftFolders } = await scanDocs(docsRoot, logger)
  const rootConfig = folders.get('') ?? {}
  const site: SiteConfig = {
    title: rootConfig.title ?? options.siteTitle ?? 'Documentation',
    description: rootConfig.description ?? '',
  }
  const theme = rootConfig.theme

  const rawPages: RawPage[] = []
  for (const absPath of files.sort()) {
    rawPages.push(await readPage(absPath, docsRoot, folders, site, logger))
  }

  const routes = new Map<string, string>()
  for (const page of rawPages) {
    const existing = routes.get(page.route)
    if (existing) {
      throw new Error(
        `[docs] Two pages resolve to the same route "${page.route}": ${existing} and ${page.rel}`,
      )
    }
    routes.set(page.route, page.rel)
  }

  const routeMap = new Map<string, string>()
  const draftKeys = new Set<string>()
  for (const page of rawPages) {
    const key = stripMarkdownExtension(page.rel)
    if (page.draft) {
      draftKeys.add(key)
      continue
    }
    routeMap.set(key, page.route)
    if (page.isIndex) routeMap.set(page.folderSegments.join('/'), page.route)
  }

  const imageIndex = createImageIndex(images, draftFolders)
  const assets = createDocsAssets(docsRoot, base, imageSettings)
  const pageIndex = createPageIndex(
    rawPages.map((page) => ({
      rel: page.rel,
      route: page.draft ? undefined : page.route,
      isIndex: page.isIndex,
      anchors: page.anchors,
    })),
    draftFolders,
  )

  const rendered: RenderedPage[] = []
  for (const page of rawPages) {
    if (page.draft) continue

    const extracted = await renderMarkdown(page.body, {
      sourceRel: page.rel,
      routeMap,
      draftKeys,
      draftFolders,
      description: page.description,
      logger,
      images: imageIndex,
      assets,
      pages: pageIndex,
    })

    rendered.push({
      raw: page,
      html: extracted.html,
      headings: extracted.headings,
      chunks: extracted.chunks,
      description: page.description || site.description,
    })
  }

  rendered.sort((a, b) => comparePages(a.raw, b.raw))

  const nav = buildNavigation(rendered, folders, site)
  const navTitles = navTitlesByRoute(nav)
  const breadcrumbs = new Map(
    rendered.map((page) => [
      page.raw.route,
      breadcrumbFor(page.raw, folders, routeMap, site, navTitles),
    ]),
  )
  const pageMap: Record<string, DocsPage> = {}
  const markdownByRoute: Record<string, string> = {}

  for (const page of rendered) {
    pageMap[page.raw.route] = {
      route: page.raw.route,
      title: page.raw.title,
      description: page.description,
      html: page.html,
      headings: page.headings,
      breadcrumb: breadcrumbs.get(page.raw.route) ?? [],
      source: page.raw.rel,
      hidden: page.raw.hidden,
    }
    markdownByRoute[page.raw.route] = page.raw.markdown
  }

  const search = buildSearchItems(
    rendered.map((page) => ({
      searchable: page.raw.searchable,
      route: page.raw.route,
      title: page.raw.title,
      breadcrumbTitles: (breadcrumbs.get(page.raw.route) ?? []).map((item) => item.title),
      chunks: page.chunks,
    })),
  )

  const canonicalRoutes = new Set(Object.keys(pageMap))
  const redirects = validateRedirects(siteRedirects, {
    canonicalRoutes,
  })

  return {
    site,
    nav,
    pageMap,
    search,
    redirects,
    theme,
    assets: assets.files,
    lightboxVariants: assets.variants,
    markdownByRoute,
  }
}

interface ScanResult {
  folders: Map<string, FolderConfig>
  files: string[]
  /** Docs-relative paths of images outside draft folders. */
  images: string[]
  draftFolders: Set<string>
}

async function scanDocs(rootDir: string, logger: DocsLogger): Promise<ScanResult> {
  const folders = new Map<string, FolderConfig>()
  const files: string[] = []
  const images: string[] = []
  const draftFolders = new Set<string>()

  async function walk(dir: string) {
    const relDir = toPosix(path.relative(rootDir, dir))
    const config = await readFolderConfig(dir, relDir, logger)
    folders.set(relDir, config)
    if (config.draft === true) {
      draftFolders.add(relDir)
      return
    }

    const entries = await fs.readdir(dir, { withFileTypes: true })
    for (const entry of entries) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue
      const abs = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        // Obsidian attachment folders hold embed targets only: never pages or nav.
        if (entry.name === ATTACHMENTS_FOLDER) await collectImages(abs)
        else await walk(abs)
      } else if (/\.md$/i.test(entry.name)) {
        if (entry.isFile()) {
          files.push(abs)
        } else if (entry.isSymbolicLink()) {
          // Follow symlinked Markdown files (e.g. docs/changelog.md -> ../CHANGELOG.md)
          // so one file can back a docs page without a second copy.
          const stat = await fs.stat(abs).catch(() => null)
          if (stat?.isFile()) files.push(abs)
        }
      } else if (entry.isFile() && isImageFile(entry.name)) {
        images.push(toPosix(path.relative(rootDir, abs)))
      }
    }
  }

  async function collectImages(dir: string) {
    const entries = await fs.readdir(dir, { withFileTypes: true })
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue
      const abs = path.join(dir, entry.name)
      if (entry.isDirectory()) await collectImages(abs)
      else if (entry.isFile() && isImageFile(entry.name)) {
        images.push(toPosix(path.relative(rootDir, abs)))
      }
    }
  }

  await walk(rootDir)
  return { folders, files, images, draftFolders }
}

async function readFolderConfig(
  dir: string,
  relDir: string,
  logger: DocsLogger,
): Promise<FolderConfig> {
  for (const name of ['config.yaml', 'config.yml']) {
    const file = path.join(dir, name)
    const raw = await fs.readFile(file, 'utf8').catch(() => null)
    if (raw === null) continue

    let data: unknown
    try {
      data = parseYaml(raw)
    } catch (error) {
      throw new Error(`[docs] Invalid YAML in ${toPosix(path.join(relDir, name))}: ${message(error)}`)
    }

    if (data === null || data === undefined) return {}
    if (!isRecord(data)) {
      throw new Error(`[docs] ${toPosix(path.join(relDir, name))} must contain a YAML object`)
    }

    const source = toPosix(path.join(relDir, name))
    if (relDir !== '' && data.theme !== undefined) {
      logger.warn(
        `[docs] ${source}: "theme" is only read from the root docs/config.yaml; ignoring`,
      )
    }
    if (relDir === '' && data.color !== undefined) {
      logger.warn(
        `[docs] ${source}: "color" applies to sidebar folder titles; the root folder is not shown in the sidebar; ignoring`,
      )
    }
    return {
      title: stringValue(data.title, 'title', source, logger),
      description: stringValue(data.description, 'description', source, logger),
      order: numberValue(data.order, 'order', source, logger),
      draft: booleanValue(data.draft, 'draft', source, logger),
      hidden: booleanValue(data.hidden, 'hidden', source, logger),
      expanded: booleanValue(data.expanded, 'expanded', source, logger),
      color:
        relDir === '' || data.color === undefined || data.color === null
          ? undefined
          : parseCssValue(data.color, 'color', source),
      theme: relDir === '' ? parseThemeConfig(data.theme, source) : undefined,
    }
  }

  return {}
}

async function readPage(
  absPath: string,
  docsRoot: string,
  folders: Map<string, FolderConfig>,
  site: SiteConfig,
  logger: DocsLogger,
): Promise<RawPage> {
  const rel = toPosix(path.relative(docsRoot, absPath))
  const raw = await fs.readFile(absPath, 'utf8')

  let parsed: { content: string; data: unknown }
  try {
    parsed = matter(raw)
  } catch (error) {
    throw new Error(`[docs] Could not parse frontmatter in ${rel}: ${message(error)}`)
  }

  const data = isRecord(parsed.data) ? parsed.data : {}
  const frontmatter: Frontmatter = {
    title: stringValue(data.title, 'title', rel, logger),
    description: stringValue(data.description, 'description', rel, logger),
    order: numberValue(data.order, 'order', rel, logger),
    draft: booleanValue(data.draft, 'draft', rel, logger),
    hidden: booleanValue(data.hidden, 'hidden', rel, logger),
    search: booleanValue(data.search, 'search', rel, logger),
    slug: stringValue(data.slug, 'slug', rel, logger),
  }

  const tree = markdownParser.parse(parsed.content)
  applyHeadingIds(tree)
  const leadingHeading = leadingH1(tree)
  const firstParagraph = firstParagraphText(tree)
  const anchors = headingAnchors(tree)

  const relNoExt = stripMarkdownExtension(rel)
  const parts = relNoExt === '' ? [] : relNoExt.split('/')
  const base = parts.length > 0 ? parts[parts.length - 1] : ''
  const isIndex = base.toLowerCase() === 'index'
  const segments = isIndex ? parts.slice(0, -1) : parts
  const folderSegments = isIndex ? segments : segments.slice(0, -1)
  const pathRoute = routeFromFilePath(relNoExt, isIndex)
  const route = frontmatter.slug
    ? normalizeRoute(frontmatter.slug, `${rel} slug`)
    : pathRoute

  const chain = folderChain(rel).map((folder) => folders.get(folder) ?? {})
  const draft = frontmatter.draft === true || chain.some((folder) => folder.draft === true)
  const hidden = frontmatter.hidden === true || chain.some((folder) => folder.hidden === true)
  // `hidden` only drops the page from nav; search stays on unless `search: false`.
  const searchable = frontmatter.search !== false

  const folderTitle = isIndex
    ? folderSegments.length > 0
      ? (folders.get(folderSegments.join('/'))?.title ??
        humanize(folderSegments[folderSegments.length - 1]))
      : site.title
    : humanize(base)

  return {
    absPath,
    rel,
    route,
    segments,
    folderSegments,
    isIndex,
    title: frontmatter.title ?? leadingHeading ?? folderTitle,
    description: frontmatter.description ?? firstParagraph,
    order: frontmatter.order ?? (isIndex ? -1 : 1000),
    draft,
    hidden,
    searchable,
    body: parsed.content,
    markdown: raw,
    anchors,
  }
}

const markdownParser = unified().use(remarkParse).use(remarkGfm)

interface ExtractState {
  headings: TocHeading[]
  headingIds: WeakMap<Heading, string>
  chunks: SearchChunk[]
  description: string
}

interface RenderContext extends ObsidianContext {
  routeMap: Map<string, string>
  draftKeys: Set<string>
  draftFolders: Set<string>
  description: string
}

interface RenderResult {
  html: string
  headings: TocHeading[]
  chunks: SearchChunk[]
}

async function renderMarkdown(source: string, context: RenderContext): Promise<RenderResult> {
  const state: ExtractState = {
    headings: [],
    headingIds: new WeakMap(),
    chunks: [],
    description: context.description,
  }

  const file = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkObsidian, context)
    .use(remarkMermaid, { sourceRel: context.sourceRel, logger: context.logger })
    .use(remarkDemoShortcodes, {
      sourceRel: context.sourceRel,
      knownDemos: knownDemoNames(),
    })
    .use(remarkHeadingIds)
    .use(remarkExtract, state)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeSlug)
    .use(rehypeDocLinks, context)
    .use(rehypeDocImages, context)
    .use(rehypeHighlight, { detect: false, ignoreMissing: true })
    .use(rehypeStringify, { allowDangerousHtml: true })
    .process(source)

  return { html: String(file), headings: state.headings, chunks: state.chunks }
}

function remarkMermaid(options: { sourceRel: string; logger: DocsLogger }) {
  let diagramIndex = 0

  return (tree: Root) => {
    visit(tree, 'code', (node: Code, index, parent) => {
      if (node.lang !== 'mermaid' || index === undefined || parent === undefined) return

      try {
        const { svg } = renderMermaid(node.value, {
          responsive: true,
          idPrefix: `mermaid-${diagramIndex}`,
          icons: peleArchitectureIcon,
        })
        diagramIndex += 1
        // Keep SVG as firstElementChild for Pele zoom; JSON-escape `<` so
        // a `</script>` in the diagram source cannot break out of the tag.
        const sourceJson = JSON.stringify(node.value).replace(/</g, '\\u003c')
        parent.children[index] = {
          type: 'html',
          value: `<figure class="mermaid-diagram">${svg}<script type="application/json" class="mermaid-source">${sourceJson}</script></figure>`,
        } as Html
      } catch (error) {
        options.logger.warn(
          `[docs] ${options.sourceRel}: could not render Mermaid diagram: ${message(error)}`,
        )
        parent.children[index] = {
          type: 'html',
          value: `<pre class="mermaid-error"><code>${escapeHtml(node.value)}</code></pre>`,
        } as Html
      }
    })
  }
}

function remarkExtract(state: ExtractState) {
  return (tree: Root) => {
    const first = tree.children[0]
    if (first?.type === 'heading' && first.depth === 1) {
      tree.children.shift()
    }

    const slugger = new GithubSlugger()
    visit(tree, 'heading', (node: Heading) => {
      const text = cleanText(mdastToString(node))
      if (!text) return
      const id = headingDomId(node, text, slugger)
      state.headingIds.set(node, id)
      if (node.depth === 2 || node.depth === 3) {
        state.headings.push({ id, text, depth: node.depth })
      }
    })

    state.chunks.push(
      ...collectSearchChunks(tree, {
        description: state.description,
        headingIds: state.headingIds,
        maxDepth: SEARCH_CHUNK_HEADING_DEPTH,
        textOf: blockText,
      }),
    )
  }
}

function rehypeDocLinks(context: RenderContext) {
  return (tree: HastRoot) => {
    visit(tree, 'element', (node: Element) => {
      if (node.tagName !== 'a') return
      const href = node.properties?.href
      if (typeof href !== 'string') return

      if (href.startsWith('#') || href.startsWith('//')) return

      if (/^[a-z][a-z0-9+.-]*:/i.test(href)) {
        if (/^https?:\/\//i.test(href)) {
          node.properties.target = '_blank'
          node.properties.rel = ['noreferrer', 'noopener']
        }
        return
      }

      if (href.startsWith('/')) return

      const hashIndex = href.indexOf('#')
      const pathname = hashIndex === -1 ? href : href.slice(0, hashIndex)
      const hash = hashIndex === -1 ? '' : href.slice(hashIndex)
      if (!pathname) return

      const isMarkdownLink = /\.md$/i.test(pathname)
      let decoded = pathname
      try {
        decoded = decodeURIComponent(pathname)
      } catch {
        // Keep the original value when it is not valid percent-encoding.
      }

      let key = path.posix.normalize(
        path.posix.join(path.posix.dirname(context.sourceRel), decoded),
      )
      key = key.replace(/^\.\//, '').replace(/\/+$/, '')
      if (key === '.') key = ''
      if (/\.md$/i.test(key)) key = key.slice(0, -3)

      const target = context.routeMap.get(key)
      if (target) {
        node.properties.href = `${target}${hash}`
        return
      }

      if (
        context.draftKeys.has(key) ||
        [...context.draftFolders].some((folder) =>
          folder === '' || key === folder || key.startsWith(`${folder}/`),
        )
      ) {
        context.logger.warn(
          `[docs] ${context.sourceRel}: link points to a draft page (${pathname})`,
        )
      } else if (isMarkdownLink) {
        context.logger.warn(`[docs] ${context.sourceRel}: broken internal link (${pathname})`)
      }
    })
  }
}

export function breadcrumbFor(
  page: RawPage,
  folders: Map<string, FolderConfig>,
  routeMap: Map<string, string>,
  site: SiteConfig,
  navTitles: Map<string, string>,
): Breadcrumb[] {
  if (page.route === '/') return []

  const items: Breadcrumb[] = [{ title: site.title, route: '/' }]
  const ancestors = page.isIndex ? page.folderSegments.slice(0, -1) : page.folderSegments

  let current = ''
  for (const segment of ancestors) {
    current = current ? `${current}/${segment}` : segment
    items.push({
      title: folders.get(current)?.title ?? humanize(segment),
      route: routeMap.get(current),
    })
  }

  // An index page's crumb names its folder as the sidebar labels it, not by
  // its leading H1 (often a generic "Summary").
  const folderSegment = page.isIndex ? page.folderSegments.at(-1) : undefined
  items.push({
    title: folderSegment
      ? (navTitles.get(page.route) ??
        folders.get(page.folderSegments.join('/'))?.title ??
        humanize(folderSegment))
      : page.title,
  })
  return items
}

export function navTitlesByRoute(
  nodes: NavNode[],
  titles = new Map<string, string>(),
): Map<string, string> {
  for (const node of nodes) {
    if (node.route) titles.set(node.route, node.title)
    if (node.type === 'folder') navTitlesByRoute(node.children, titles)
  }
  return titles
}

export function buildNavigation(
  pages: RenderedPage[],
  folders: Map<string, FolderConfig>,
  site: SiteConfig,
): NavNode[] {
  const root: InternalFolder = {
    kind: 'folder',
    segments: [],
    title: site.title,
    order: 0,
    expanded: false,
    children: [],
  }
  const folderNodes = new Map<string, InternalFolder>([['', root]])

  const ensureFolder = (segments: string[]): InternalFolder => {
    let current = root
    const walked: string[] = []
    for (const segment of segments) {
      walked.push(segment)
      const key = walked.join('/')
      let node = folderNodes.get(key)
      if (!node) {
        const config = folders.get(key)
        node = {
          kind: 'folder',
          segments: [...walked],
          title: config?.title ?? humanize(segment),
          order: config?.order ?? 1000,
          expanded: config?.expanded === true,
          color: config?.color,
          children: [],
        }
        folderNodes.set(key, node)
        current.children.push(node)
      }
      current = node
    }
    return current
  }

  for (const page of pages) {
    if (page.raw.hidden) continue
    const folder = ensureFolder(page.raw.folderSegments)
    folder.children.push({ kind: 'page', page: page.raw })
  }

  const isIndexPage = (
    node: InternalNavNode,
  ): node is { kind: 'page'; page: RawPage } =>
    node.kind === 'page' && node.page.isIndex

  const toNav = (node: InternalFolder): NavNode[] => {
    // The root index is the Home page; keep it as a normal nav item.
    const atRoot = node.segments.length === 0
    const children = node.children
      .filter((child) => atRoot || !isIndexPage(child))
      .sort((a, b) => {
        const orderA = navOrder(a)
        const orderB = navOrder(b)
        if (orderA !== orderB) return orderA - orderB
        return navTitle(a).localeCompare(navTitle(b), undefined, { sensitivity: 'base' })
      })

    return children.flatMap((child): NavNode[] => {
      if (child.kind === 'page') {
        return [
          {
            type: 'page',
            id: `page:${child.page.route}`,
            title: child.page.title,
            route: child.page.route,
          },
        ]
      }

      // Fold the folder index page into the folder link instead of listing it
      // as a duplicate child with the same title.
      const indexPage = child.children.find(isIndexPage)
      const nested = toNav(child)
      if (nested.length === 0 && !indexPage) return []
      // A folder whose only child is its index page becomes a plain page link
      // titled after the folder config, not a childless folder row.
      if (indexPage && child.children.length === 1) {
        return [
          {
            type: 'page',
            id: `page:${indexPage.page.route}`,
            title: folders.get(child.segments.join('/'))?.title ?? indexPage.page.title,
            route: indexPage.page.route,
            ...(child.color ? { color: child.color } : {}),
          },
        ]
      }
      const folder: NavFolder = {
        type: 'folder',
        id: `folder:${child.segments.join('/')}`,
        title: child.title,
        ...(indexPage ? { route: indexPage.page.route } : {}),
        ...(child.expanded ? { expanded: true } : {}),
        ...(child.color ? { color: child.color } : {}),
        children: nested,
      }
      return [folder]
    })
  }

  return toNav(root)
}

function navOrder(node: InternalNavNode): number {
  return node.kind === 'folder' ? node.order : node.page.order
}
function navTitle(node: InternalNavNode): string {
  return node.kind === 'folder' ? node.title : node.page.title
}

function comparePages(a: RawPage, b: RawPage): number {
  if (a.order !== b.order) return a.order - b.order
  return a.title.localeCompare(b.title, undefined, { sensitivity: 'base' })
}

function folderChain(rel: string): string[] {
  const dir = path.posix.dirname(rel)
  const chain = ['']
  if (dir === '.') return chain

  const segments = dir.split('/')
  let current = ''
  for (const segment of segments) {
    current = current ? `${current}/${segment}` : segment
    chain.push(current)
  }
  return chain
}

function leadingH1(tree: Root): string | null {
  const first = tree.children[0]
  if (first?.type === 'heading' && first.depth === 1) {
    const text = cleanText(obsidianPlainText(mdastToString(first)))
    return text || null
  }
  return null
}

function firstParagraphText(tree: Root): string {
  for (const child of tree.children) {
    if (child.type === 'paragraph') {
      return cleanText(obsidianPlainText(mdastToString(child))).slice(0, 220)
    }
  }
  return ''
}

/**
 * Heading ids as rehype-slug assigns them (leading H1 is removed and has none).
 * Explicit `{#id}` from `applyHeadingIds` wins; otherwise github-slugger text.
 */
function headingAnchors(tree: Root): HeadingAnchor[] {
  const anchors: HeadingAnchor[] = []
  const slugger = new GithubSlugger()
  const leading = tree.children[0]
  visit(tree, 'heading', (node: Heading) => {
    if (node === leading && node.depth === 1) return
    const text = cleanText(obsidianPlainText(mdastToString(node)))
    if (text) anchors.push({ text, id: headingDomId(node, text, slugger) })
  })
  const title = leadingH1(tree)
  if (title) anchors.push({ text: title, id: '' })
  return anchors
}

/** Match rehype-slug: keep authored ids, reserve them in the slugger. */
function headingDomId(node: Heading, text: string, slugger: GithubSlugger): string {
  const explicit = readHeadingId(node)
  if (explicit) {
    slugger.slug(explicit)
    return explicit
  }
  return slugger.slug(text)
}

function stripMarkdownExtension(value: string): string {
  return value.replace(/\.md$/i, '')
}

/** Like mdast-util-to-string, but separates block children (callout title/body, list items). */
function blockText(node: Nodes): string {
  if (
    'children' in node &&
    node.type !== 'paragraph' &&
    node.type !== 'heading' &&
    node.type !== 'tableCell'
  ) {
    return node.children.map((child) => blockText(child as Nodes)).join(' ')
  }
  return mdastToString(node)
}

function humanize(value: string): string {
  const cleaned = value.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim()
  return cleaned ? cleaned[0].toUpperCase() + cleaned.slice(1) : value
}

function cleanText(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

function toPosix(value: string): string {
  return value.split(path.sep).join('/')
}

function isInside(root: string, file: string): boolean {
  const rel = path.relative(root, file)
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function stringValue(
  value: unknown,
  key: string,
  source: string,
  logger: DocsLogger,
): string | undefined {
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'string') {
    logger.warn(`[docs] ${source}: "${key}" must be a string, ignoring`)
    return undefined
  }
  const trimmed = value.trim()
  return trimmed || undefined
}

function numberValue(
  value: unknown,
  key: string,
  source: string,
  logger: DocsLogger,
): number | undefined {
  if (value === undefined || value === null) return undefined
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) {
    return Number(value)
  }
  logger.warn(`[docs] ${source}: "${key}" must be a number, ignoring`)
  return undefined
}

function booleanValue(
  value: unknown,
  key: string,
  source: string,
  logger: DocsLogger,
): boolean | undefined {
  if (value === undefined || value === null) return undefined
  if (typeof value === 'boolean') return value
  logger.warn(`[docs] ${source}: "${key}" must be true or false, ignoring`)
  return undefined
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
