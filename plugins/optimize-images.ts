import { promises as fs } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import type { Plugin } from 'vite'

export const RASTER_EXTENSIONS: ReadonlySet<string> = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif'])

/** Output folder for docs images, relative to `dist/`. */
export const DOCS_ASSET_DIR = 'assets/docs'

/** Lightbox variants are already sized and encoded; the inline optimizer must skip them. */
export const LIGHTBOX_VARIANT_SUFFIX = '.lightbox.webp'

/** WebP's hard per-side limit. */
const WEBP_MAX_DIMENSION = 16383

/** Re-encode a lightbox variant at lower quality when it exceeds this size. */
const LIGHTBOX_BYTE_BUDGET = 4 * 1024 * 1024
const LIGHTBOX_FALLBACK_QUALITIES = [65, 50]

export interface ImageOptimizeOptions {
  /** Set false or DOCS_OPTIMIZE_IMAGES=0 to skip. Default true. */
  enabled?: boolean
  /** Inline image width cap in pixels. Default 1920. */
  maxWidth?: number
  /** JPEG/WebP/AVIF quality 1–100. Default 80. */
  quality?: number
  /** Lightbox variant width cap for images wider than `maxWidth`. Default 8192. */
  lightboxMaxWidth?: number
}

export interface ImageOptimizeSettings {
  maxWidth: number
  quality: number
  lightboxMaxWidth: number
}

/** Effective settings (env overrides options), or null when optimization is disabled. */
export function resolveImageOptimizeSettings(
  options: ImageOptimizeOptions = {},
): ImageOptimizeSettings | null {
  if (options.enabled === false || process.env.DOCS_OPTIMIZE_IMAGES === '0') return null
  return {
    maxWidth: readPositiveInt(process.env.DOCS_IMAGE_MAX_WIDTH) ?? options.maxWidth ?? 1920,
    quality: readPositiveInt(process.env.DOCS_IMAGE_QUALITY) ?? options.quality ?? 80,
    lightboxMaxWidth: Math.min(
      readPositiveInt(process.env.DOCS_LIGHTBOX_MAX_WIDTH) ?? options.lightboxMaxWidth ?? 8192,
      WEBP_MAX_DIMENSION,
    ),
  }
}

export function isLightboxVariant(file: string): boolean {
  return file.toLowerCase().endsWith(LIGHTBOX_VARIANT_SUFFIX)
}

/**
 * Size of the lightbox variant for an image whose inline copy gets capped at
 * `maxWidth`, or null when the inline copy is already full resolution.
 */
export function lightboxVariantSize(
  image: { width: number; height: number },
  settings: Pick<ImageOptimizeSettings, 'maxWidth' | 'lightboxMaxWidth'>,
): { width: number; height: number } | null {
  const { width, height } = image
  if (!(width > settings.maxWidth) || !(height > 0)) return null
  const scale = Math.min(1, settings.lightboxMaxWidth / width, WEBP_MAX_DIMENSION / height)
  const size = {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
  return size.width > settings.maxWidth ? size : null
}

/**
 * Everything besides the source bytes that determines a variant's output.
 * Hashed into its file name so changed settings get a new immutable URL.
 */
export function lightboxVariantKey(size: { width: number; height: number }, quality: number): string {
  return [
    `${size.width}x${size.height}`,
    `webp-q${quality}`,
    `fallback-${LIGHTBOX_FALLBACK_QUALITIES.join('-')}`,
    `budget-${LIGHTBOX_BYTE_BUDGET}`,
  ].join(':')
}

/** Encodes a lightbox variant as WebP at exactly `size`, within the byte budget where possible. */
export async function renderLightboxVariant(
  file: string,
  size: { width: number; height: number },
  quality: number,
  logger: { warn(message: string): void } = console,
): Promise<Buffer> {
  const encode = (q: number) =>
    sharp(file, { failOn: 'none' })
      .rotate()
      .resize({ width: size.width, height: size.height, fit: 'fill' })
      .webp({ quality: q })
      .toBuffer()

  let output = await encode(quality)
  for (const fallback of LIGHTBOX_FALLBACK_QUALITIES) {
    if (output.byteLength <= LIGHTBOX_BYTE_BUDGET || fallback >= quality) continue
    output = await encode(fallback)
  }
  if (output.byteLength > LIGHTBOX_BYTE_BUDGET) {
    logger.warn(
      `[docs] Lightbox variant for ${path.basename(file)} is ${formatBytes(output.byteLength)} ` +
        `(budget ${formatBytes(LIGHTBOX_BYTE_BUDGET)}); lower DOCS_LIGHTBOX_MAX_WIDTH to shrink it.`,
    )
  }
  return output
}

export interface ImageOptimizeResult {
  file: string
  before: number
  after: number
}

export const OPTIMIZE_IMAGES_PLUGIN_NAME = 'docs-optimize-images'

/** Exposed as `plugin.api` so the docs plugin sizes lightbox variants with the same settings. */
export interface OptimizeImagesApi {
  settings(): ImageOptimizeSettings | null
}

/**
 * Build-time raster optimizer for files Vite copied into `dist/` from `public/`.
 *
 * Uses sharp (libvips) rather than ffmpeg: still-image encode/resize is the
 * whole job, sharp is lighter to depend on in Node, and it avoids shipping a
 * full multimedia toolchain for docs photos and screenshots.
 */
export function optimizeImagesPlugin(options: ImageOptimizeOptions = {}): Plugin<OptimizeImagesApi> {
  let outDir = path.resolve(process.cwd(), 'dist')
  let isSsr = false

  return {
    name: OPTIMIZE_IMAGES_PLUGIN_NAME,
    apply: 'build',
    api: {
      settings: () => resolveImageOptimizeSettings(options),
    },

    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
      isSsr = Boolean(config.build.ssr)
    },

    async closeBundle() {
      if (isSsr) return
      const settings = resolveImageOptimizeSettings(options)
      if (!settings) return

      const results = await optimizeImagesInDir(outDir, settings)
      if (results.length === 0) return

      const before = results.reduce((sum, item) => sum + item.before, 0)
      const after = results.reduce((sum, item) => sum + item.after, 0)
      const saved = before - after
      console.log(
        `Optimized ${results.length} image${results.length === 1 ? '' : 's'}: ` +
          `${formatBytes(before)} → ${formatBytes(after)} (−${formatBytes(saved)})`,
      )
    },
  }
}

export async function optimizeImagesInDir(
  rootDir: string,
  options: { maxWidth: number; quality: number },
): Promise<ImageOptimizeResult[]> {
  const files = await listRasterFiles(rootDir)
  const results: ImageOptimizeResult[] = []

  for (const file of files) {
    const result = await optimizeImageFile(file, options)
    if (result) results.push(result)
  }

  return results
}

export async function optimizeImageBuffer(
  content: Buffer,
  extension: string,
  options: { maxWidth: number; quality: number },
): Promise<Buffer | null> {
  const ext = extension.toLowerCase()
  if (!RASTER_EXTENSIONS.has(ext)) return null
  let pipeline = sharp(content, { failOn: 'none' }).rotate()
  const metadata = await pipeline.metadata()
  if ((metadata.pages ?? 1) > 1) return null
  const width = (metadata.autoOrient ?? metadata).width ?? 0
  if (width > options.maxWidth) {
    pipeline = pipeline.resize({
      width: options.maxWidth,
      withoutEnlargement: true,
    })
  }

  switch (ext) {
    case '.jpg':
    case '.jpeg':
      pipeline = pipeline.jpeg({ quality: options.quality, mozjpeg: true })
      break
    case '.png':
      pipeline = pipeline.png({ compressionLevel: 9 })
      break
    case '.webp':
      pipeline = pipeline.webp({ quality: options.quality })
      break
    case '.avif':
      pipeline = pipeline.avif({ quality: options.quality })
      break
    default:
      return null
  }

  const output = await pipeline.toBuffer()
  return output.byteLength < content.byteLength ? output : null
}

export async function optimizeImageFile(
  file: string,
  options: { maxWidth: number; quality: number },
): Promise<ImageOptimizeResult | null> {
  const content = await fs.readFile(file)
  const output = await optimizeImageBuffer(content, path.extname(file), options)
  if (!output) return null

  await fs.writeFile(file, output)
  return { file, before: content.byteLength, after: output.byteLength }
}

async function listRasterFiles(rootDir: string): Promise<string[]> {
  const results: string[] = []

  async function walk(dir: string) {
    let entries
    try {
      entries = await fs.readdir(dir, { withFileTypes: true })
    } catch {
      return
    }

    for (const entry of entries) {
      const abs = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        const rel = path.relative(rootDir, abs).split(path.sep).join('/')
        if (rel === DOCS_ASSET_DIR) continue
        await walk(abs)
        continue
      }
      if (!entry.isFile() || isLightboxVariant(entry.name)) continue
      if (RASTER_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
        results.push(abs)
      }
    }
  }

  await walk(rootDir)
  return results.sort()
}

function readPositiveInt(value: string | undefined): number | undefined {
  if (!value) return undefined
  const parsed = Number.parseInt(value, 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}
