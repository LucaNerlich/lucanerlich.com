import assert from 'node:assert/strict'
import {describe, it} from 'node:test'
import {mkdtemp, mkdir, readFile, rm} from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import {createHash} from 'node:crypto'
import {createDocsAssets} from './doc-images.ts'
import {
    optimizeImageBuffer,
    optimizeImageFile,
    optimizeImagesInDir,
} from './optimize-images.ts'

const rawImage = (width: number, height: number) => {
    const data = Buffer.alloc(width * height * 3)
    for (let i = 0; i < data.length; i += 1) data[i] = (i * 31) % 256
    return sharp(data, {raw: {width, height, channels: 3}})
}

const displayWidth = async (file: string) => {
    const metadata = await sharp(file).metadata()
    return (metadata.autoOrient ?? metadata).width ?? 0
}

describe('optimizeImageFile', () => {
    it('caps display width for EXIF orientation 6 and non-rotated images', async () => {
        const dir = await mkdtemp(path.join(os.tmpdir(), 'optimize-images-'))
        try {
            const rotated = path.join(dir, 'rotated.jpg')
            await rawImage(1000, 3000)
                .jpeg({quality: 100})
                .withMetadata({orientation: 6})
                .toFile(rotated)
            const result = await optimizeImageFile(rotated, {maxWidth: 1920, quality: 80})
            assert.ok(result, 'rotated image was optimized')
            assert.ok((await displayWidth(rotated)) <= 1920)

            const plain = path.join(dir, 'plain.jpg')
            await rawImage(3000, 1000)
                .jpeg({quality: 100})
                .withMetadata({orientation: 1})
                .toFile(plain)
            assert.ok(await optimizeImageFile(plain, {maxWidth: 1920, quality: 80}))
            assert.ok((await displayWidth(plain)) <= 1920)
        } finally {
            await rm(dir, {recursive: true, force: true})
        }
    })

    it('hashes the optimized docs image bytes emitted for immutable URLs', async () => {
        const dir = await mkdtemp(path.join(os.tmpdir(), 'optimize-docs-'))
        try {
            const file = path.join(dir, 'wide.png')
            await rawImage(1600, 400).png({compressionLevel: 0}).toFile(file)
            const assets = createDocsAssets(dir, '/', {
                maxWidth: 400,
                quality: 60,
                lightboxMaxWidth: 8192,
            })
            const url = await assets.url('wide.png')
            const entry = [...assets.files.entries()][0]
            assert.ok(entry)
            const [fileName, source] = entry
            assert.ok(Buffer.isBuffer(source))
            assert.equal(entry[0], fileName)
            const hash = createHash('sha256').update(source).digest('hex').slice(0, 10)
            assert.ok(fileName.includes(`-${hash}.png`))
            assert.equal(url, `/${fileName}`)
            const encoded = await optimizeImageBuffer(source, '.png', {
                maxWidth: 400,
                quality: 60,
            })
            assert.equal(encoded, null, 'emitted bytes are already optimized')

            const variant = [...assets.files.entries()].find(([name]) => name.endsWith('.lightbox.webp'))
            assert.ok(variant, 'lightbox variant registered')
            const [variantName, variantSource] = variant
            const variantHash = createHash('sha256')
                .update(variantSource)
                .digest('hex')
                .slice(0, 10)
            assert.ok(variantName.includes(`-${variantHash}.lightbox.webp`))
            assert.ok(variantName.endsWith('.lightbox.webp'))
        } finally {
            await rm(dir, {recursive: true, force: true})
        }
    })

    it('skips non-raster extensions without invoking sharp', async () => {
        assert.equal(
            await optimizeImageBuffer(Buffer.from('<svg/>'), '.svg', {
                maxWidth: 400,
                quality: 60,
            }),
            null,
        )
        assert.equal(
            await optimizeImageBuffer(Buffer.alloc(0), '.gif', {
                maxWidth: 400,
                quality: 60,
            }),
            null,
        )
    })

    it('does not rewrite docs assets during the post-build optimizer pass', async () => {
        const dir = await mkdtemp(path.join(os.tmpdir(), 'optimize-skip-'))
        try {
            const docsDir = path.join(dir, 'assets', 'docs')
            const publicDir = path.join(dir, 'public')
            await mkdir(docsDir, {recursive: true})
            await mkdir(publicDir, {recursive: true})
            const docsFile = path.join(docsDir, 'wide.png')
            const publicFile = path.join(publicDir, 'wide.png')
            await rawImage(1600, 400).png({compressionLevel: 0}).toFile(docsFile)
            await rawImage(1600, 400).png({compressionLevel: 0}).toFile(publicFile)
            const beforeDocs = await readFile(docsFile)

            const results = await optimizeImagesInDir(dir, {maxWidth: 400, quality: 60})
            assert.deepEqual(
                results.map((item) => item.file),
                [publicFile],
            )
            assert.ok(beforeDocs.equals(await readFile(docsFile)))
            assert.ok((await displayWidth(publicFile)) <= 400)
        } finally {
            await rm(dir, {recursive: true, force: true})
        }
    })

    it('skips multi-page animated images to preserve frames', async () => {
        const frame = async (seed: number) => {
            const data = Buffer.alloc(32 * 32 * 4)
            for (let i = 0; i < data.length; i += 1) data[i] = (i * seed) % 256
            return sharp(data, {raw: {width: 32, height: 32, channels: 4}})
                .png()
                .toBuffer()
        }
        const frames = [await frame(31), await frame(67)]
        const animated = await sharp(frames, {join: {animated: true}})
            .webp({quality: 100})
            .toBuffer()
        const metadata = await sharp(animated, {animated: true}).metadata()
        assert.ok((metadata.pages ?? 1) > 1, 'fixture is multi-page')
        assert.equal(
            await optimizeImageBuffer(animated, '.webp', {maxWidth: 16, quality: 80}),
            null,
        )

        const still = await rawImage(64, 32).webp({quality: 100}).toBuffer()
        assert.ok(await optimizeImageBuffer(still, '.webp', {maxWidth: 16, quality: 80}))
    })
})
