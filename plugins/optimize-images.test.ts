import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, it } from 'node:test'
import sharp from 'sharp'
import { optimizeImageFile, optimizeImagesInDir } from './optimize-images.ts'

describe('optimizeImagesInDir', () => {
  it('compresses and downscales a large JPEG in place', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'docs-optimize-images-'))
    try {
      const file = path.join(dir, 'hero.jpg')
      const before = await sharp({
        create: {
          width: 2400,
          height: 1600,
          channels: 3,
          background: { r: 32, g: 96, b: 180 },
        },
      })
        .jpeg({ quality: 95 })
        .toBuffer()
      await writeFile(file, before)

      const results = await optimizeImagesInDir(dir, { maxWidth: 1280, quality: 75 })
      assert.equal(results.length, 1)
      assert.equal(results[0]?.before, before.byteLength)

      const after = await readFile(file)
      assert.ok(after.byteLength < before.byteLength)

      const meta = await sharp(after).metadata()
      assert.equal(meta.width, 1280)
      assert.ok((meta.height ?? 0) < 1600)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('leaves an already-small PNG alone when output would grow', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'docs-optimize-images-'))
    try {
      const file = path.join(dir, 'tiny.png')
      const before = await sharp({
        create: {
          width: 16,
          height: 16,
          channels: 3,
          background: { r: 0, g: 0, b: 0 },
        },
      })
        .png({ compressionLevel: 9 })
        .toBuffer()
      await writeFile(file, before)

      const result = await optimizeImageFile(file, { maxWidth: 1920, quality: 80 })
      assert.equal(result, null)
      const after = await readFile(file)
      assert.deepEqual(after, before)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
