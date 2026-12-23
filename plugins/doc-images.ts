import { createHash } from 'node:crypto'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { visit } from 'unist-util-visit'
import type { Element, Root as HastRoot } from 'hast'
import {
  DOCS_ASSET_DIR,
  LIGHTBOX_VARIANT_SUFFIX,
  RASTER_EXTENSIONS,
  lightboxVariantSize,
  optimizeImageBuffer,
  renderLightboxVariant,
  type ImageOptimizeSettings,
} from './optimize-images.ts'

export { DOCS_ASSET_DIR }

const IMAGE_TYPES: ReadonlyMap<string, string> = new Map([
  ['.apng', 'image/apng'],
  ['.avif', 'image/avif'],
  ['.bmp', 'image/bmp'],
  ['.gif', 'image/gif'],
  ['.jpeg', 'image/jpeg'],
  ['.jpg', 'image/jpeg'],
  ['.png', 'image/png'],
  ['.svg', 'image/svg+xml'],
  ['.webp', 'image/webp'],
])

/** Obsidian's per-note attachment folder (`attachmentFolderPath: ./_attachments`). */
export const ATTACHMENTS_FOLDER = '_attachments'

export type WarnLogger = { warn(message: string): void }

export function isImageFile(name: string): boolean {
  return IMAGE_TYPES.has(path.posix.extname(name).toLowerCase())
}

export function imageContentType(file: string): string {
  return IMAGE_TYPES.get(path.extname(file).toLowerCase()) ?? 'application/octet-stream'
}

export interface DocsImageIndex {
  /** NFC docs-relative path → actual docs-relative path. */
  exact: Map<string, string>
  /** Lower-cased NFC path → matching docs-relative paths. */
  folded: Map<string, string[]>
  /** Lower-cased NFC basename → matching docs-relative paths. */
  byName: Map<string, string[]>
  draftFolders: ReadonlySet<string>
}

/** Index of publishable images (`rels` must already exclude draft folders). */
export function createImageIndex(
  rels: readonly string[],
  draftFolders: ReadonlySet<string>,
): DocsImageIndex {
  const index: DocsImageIndex = {
    exact: new Map(),
    folded: new Map(),
    byName: new Map(),
    draftFolders,
  }

  for (const rel of rels) {
    const key = rel.normalize('NFC')
    index.exact.set(key, rel)
    push(index.folded, key.toLowerCase(), rel)
    push(index.byName, path.posix.basename(key).toLowerCase(), rel)
  }
  return index
}

export type ImageResolution = { ok: true; rel: string } | { ok: false; reason: string }

/**
 * Resolves an image reference from a page the way Obsidian does: relative to the
 * note, then the note's `_attachments/`, then from the vault (docs) root, then a
 * vault-wide unique filename. Only indexed (non-draft) images under docs/ can match.
 */
export function resolveDocsImage(
  target: string,
  sourceRel: string,
  index: DocsImageIndex,
): ImageResolution {
  const noteDir = path.posix.dirname(sourceRel) === '.' ? '' : path.posix.dirname(sourceRel)
  const variants = unique([target, safeDecode(target)].map((value) => value.normalize('NFC')))

  let triedInside = false
  let draftHit: string | undefined

  for (const variant of variants) {
    const candidates = [path.posix.join(noteDir, variant)]
    if (!variant.includes('/')) {
      candidates.push(path.posix.join(noteDir, ATTACHMENTS_FOLDER, variant))
    }
    candidates.push(variant.replace(/^\/+/, ''))

    for (const candidate of candidates) {
      const rel = path.posix.normalize(candidate)
      if (rel === '..' || rel.startsWith('../') || path.posix.isAbsolute(rel)) continue
      triedInside = true

      const hit = lookupPath(index, rel)
      if (hit) return { ok: true, rel: hit }
      if (!draftHit && isInDraftFolder(rel, index.draftFolders)) draftHit = rel
    }
  }

  for (const variant of variants) {
    if (variant.includes('/')) continue
    const matches = index.byName.get(variant.toLowerCase()) ?? []
    if (matches.length === 1) return { ok: true, rel: matches[0] }
    if (matches.length > 1) {
      return {
        ok: false,
        reason: `is ambiguous (matches ${matches.join(', ')}); use a path`,
      }
    }
  }

  if (draftHit) return { ok: false, reason: `is in a draft folder and is not published (${draftHit})` }
  if (!triedInside) return { ok: false, reason: 'points outside docs/' }
  return { ok: false, reason: 'not found' }
}

export interface LightboxVariant {
  /** Public URL of the WebP lightbox variant. */
  url: string
  width: number
  height: number
}

export interface LightboxVariantSource {
  /** Rendered WebP bytes emitted under the hashed filename. */
  source: Buffer
}

export type LightboxVariantSettings = Pick<
  ImageOptimizeSettings,
  'maxWidth' | 'lightboxMaxWidth' | 'quality'
>

export interface DocsAssets {
  /** Public URL for a docs-relative image; registers it for serving/emitting. */
  url(rel: string): Promise<string>
  /** Lightbox variant for a public URL returned by `url()`, if the image needs one. */
  lightbox(url: string): LightboxVariant | undefined
  /** Emitted file name (e.g. `assets/docs/name-hash.png`) → source path or optimized bytes. */
  files: Map<string, string | Buffer>
  /** Emitted lightbox variant file name → source and target size. */
  variants: Map<string, LightboxVariantSource>
}

/**
 * Content-hashed URLs, so dist output is deterministic and safe to cache as immutable.
 *
 * With `lightbox` settings (production builds), raster images wider than the
 * inline cap also get a larger WebP variant that only the lightbox loads.
 */
export function createDocsAssets(
  docsRoot: string,
  base: string,
  lightbox?: LightboxVariantSettings | null,
  logger?: WarnLogger,
): DocsAssets {
  const files = new Map<string, string | Buffer>()
  const variants = new Map<string, LightboxVariantSource>()
  const lightboxByUrl = new Map<string, LightboxVariant>()
  const urls = new Map<string, Promise<string>>()

  const register = async (rel: string) => {
    const absPath = path.join(docsRoot, ...rel.split('/'))
    const content = await fs.readFile(absPath)
    const extension = path.posix.extname(rel)
    const optimized = lightbox
      ? await optimizeImageBuffer(content, extension, lightbox)
      : null
    const output = optimized ?? content
    const hash = createHash('sha256').update(output).digest('hex').slice(0, 10)
    const stem =
      path.posix
        .basename(rel, extension)
        .normalize('NFKD')
        .replace(/[^A-Za-z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .toLowerCase() || 'image'
    const fileName = `${DOCS_ASSET_DIR}/${stem}-${hash}${extension.toLowerCase()}`
    files.set(fileName, optimized ?? absPath)
    const url = `${base}${fileName}`

    if (lightbox && RASTER_EXTENSIONS.has(extension.toLowerCase())) {
      const size = await measureLightboxVariant(content, lightbox)
      if (size) {
        const variantSource = await renderLightboxVariant(
          absPath,
          size,
          lightbox.quality,
          logger,
        )
        const variantHash = createHash('sha256')
          .update(variantSource)
          .digest('hex')
          .slice(0, 10)
        const variantName = `${DOCS_ASSET_DIR}/${stem}-${variantHash}${LIGHTBOX_VARIANT_SUFFIX}`
        variants.set(variantName, { source: variantSource })
        lightboxByUrl.set(url, { url: `${base}${variantName}`, ...size })
      }
    }
    return url
  }

  return {
    files,
    variants,
    url(rel) {
      let url = urls.get(rel)
      if (!url) {
        url = register(rel)
        urls.set(rel, url)
      }
      return url
    },
    lightbox(url) {
      return lightboxByUrl.get(url)
    },
  }
}

async function measureLightboxVariant(
  content: Buffer,
  settings: LightboxVariantSettings,
): Promise<{ width: number; height: number } | null> {
  try {
    const metadata = await sharp(content, { failOn: 'none' }).metadata()
    const { width, height } = metadata.autoOrient ?? metadata
    return width && height ? lightboxVariantSize({ width, height }, settings) : null
  } catch {
    return null
  }
}

export interface DocImagesContext {
  sourceRel: string
  images: DocsImageIndex
  assets: DocsAssets
  logger: WarnLogger
}

/**
 * Rewrites relative `<img src>` (Markdown images and raw HTML) to published docs
 * image URLs. Absolute paths (`public/`), external URLs, and data URIs are untouched.
 * Images with a lightbox variant (including Obsidian embeds) get
 * `data-lightbox-src|width|height`, which the client lightbox prefers over `src`.
 */
export function rehypeDocImages(context: DocImagesContext) {
  return async (tree: HastRoot) => {
    const pending: Promise<void>[] = []

    visit(tree, 'element', (node: Element) => {
      if (node.tagName !== 'img') return
      const src = node.properties?.src
      if (typeof src !== 'string' || !isRelativeReference(src)) return

      const target = src.replace(/[?#].*$/, '')
      if (!target) return

      const resolved = resolveDocsImage(target, context.sourceRel, context.images)
      if (!resolved.ok) {
        context.logger.warn(`[docs] ${context.sourceRel}: image ${resolved.reason} (${src})`)
        return
      }

      pending.push(
        context.assets.url(resolved.rel).then((url) => {
          node.properties.src = url
        }),
      )
    })

    await Promise.all(pending)

    visit(tree, 'element', (node: Element) => {
      if (node.tagName !== 'img') return
      const src = node.properties?.src
      const variant = typeof src === 'string' ? context.assets.lightbox(src) : undefined
      if (!variant) return
      node.properties.dataLightboxSrc = variant.url
      node.properties.dataLightboxWidth = variant.width
      node.properties.dataLightboxHeight = variant.height
    })
  }
}

function isRelativeReference(src: string): boolean {
  if (src === '' || src.startsWith('/') || src.startsWith('#')) return false
  return !/^[a-z][a-z0-9+.-]*:/i.test(src)
}

function lookupPath(index: DocsImageIndex, rel: string): string | undefined {
  const exact = index.exact.get(rel)
  if (exact) return exact
  const folded = index.folded.get(rel.toLowerCase())
  return folded?.length === 1 ? folded[0] : undefined
}

export function isInDraftFolder(rel: string, draftFolders: ReadonlySet<string>): boolean {
  for (const folder of draftFolders) {
    if (folder === '' || rel === folder || rel.startsWith(`${folder}/`)) return true
  }
  return false
}

export function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

function unique(values: string[]): string[] {
  return [...new Set(values)]
}

function push(map: Map<string, string[]>, key: string, value: string) {
  const list = map.get(key)
  if (list) list.push(value)
  else map.set(key, [value])
}
