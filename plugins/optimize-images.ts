import { promises as fs } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import type { Plugin } from 'vite'

const RASTER_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif'])

export interface ImageOptimizeOptions {
  /** Set false or DOCS_OPTIMIZE_IMAGES=0 to skip. Default true. */
  enabled?: boolean
  /** Longest edge in CSS pixels. Default 1920. */
  maxWidth?: number
  /** JPEG/WebP/AVIF quality 1–100. Default 80. */
  quality?: number
}

export interface ImageOptimizeResult {
  file: string
  before: number
  after: number
}

/**
 * Build-time raster optimizer for files Vite copied into `dist/` from `public/`.
 *
 * Uses sharp (libvips) rather than ffmpeg: still-image encode/resize is the
 * whole job, sharp is lighter to depend on in Node, and it avoids shipping a
 * full multimedia toolchain for docs photos and screenshots.
 */
export function optimizeImagesPlugin(options: ImageOptimizeOptions = {}): Plugin {
  let outDir = path.resolve(process.cwd(), 'dist')
  let isSsr = false

  return {
    name: 'docs-optimize-images',
    apply: 'build',

    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
      isSsr = Boolean(config.build.ssr)
    },

    async closeBundle() {
      if (isSsr) return
      if (options.enabled === false || process.env.DOCS_OPTIMIZE_IMAGES === '0') {
        return
      }

      const maxWidth = readPositiveInt(process.env.DOCS_IMAGE_MAX_WIDTH) ?? options.maxWidth ?? 1920
      const quality = readPositiveInt(process.env.DOCS_IMAGE_QUALITY) ?? options.quality ?? 80

      const results = await optimizeImagesInDir(outDir, { maxWidth, quality })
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

export async function optimizeImageFile(
  file: string,
  options: { maxWidth: number; quality: number },
): Promise<ImageOptimizeResult | null> {
  const before = (await fs.stat(file)).size
  const extension = path.extname(file).toLowerCase()

  let pipeline = sharp(file, { failOn: 'none' }).rotate()
  const metadata = await pipeline.metadata()
  const width = metadata.width ?? 0
  if (width > options.maxWidth) {
    pipeline = pipeline.resize({
      width: options.maxWidth,
      withoutEnlargement: true,
    })
  }

  switch (extension) {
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
  if (output.byteLength >= before) return null

  await fs.writeFile(file, output)
  return { file, before, after: output.byteLength }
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
        if (entry.name === 'assets' && path.basename(dir) === path.basename(rootDir)) {
          // Still walk hashed Vite assets and public copies under dist/assets.
          await walk(abs)
          continue
        }
        await walk(abs)
        continue
      }
      if (!entry.isFile()) continue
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
