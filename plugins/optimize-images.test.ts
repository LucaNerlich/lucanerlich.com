import assert from 'node:assert/strict'
import {describe, it} from 'node:test'
import {mkdtemp, rm} from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import {createHash} from 'node:crypto'
import {createDocsAssets} from './doc-images.ts'
import {optimizeImageBuffer, optimizeImageFile} from './optimize-images.ts'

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
        } finally {
            await rm(dir, {recursive: true, force: true})
        }
    })
})
