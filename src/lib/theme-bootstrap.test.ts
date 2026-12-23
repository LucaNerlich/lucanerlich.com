import assert from 'node:assert/strict'
import {describe, it} from 'node:test'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8')
const script = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1]
assert.ok(script, 'inline theme bootstrap script found in index.html')

function runBootstrap(options: {
    storageThrows?: boolean
    stored?: string | null
    prefersDark?: boolean
}) {
    const dataset: Record<string, string> = {}
    const context = {
        localStorage: {
            getItem: () => {
                if (options.storageThrows) throw new Error('storage blocked')
                return options.stored ?? null
            },
        },
        window: {
            matchMedia: () => ({matches: Boolean(options.prefersDark)}),
        },
        document: {documentElement: {dataset}},
    }
    vm.runInNewContext(script!, context)
    return dataset
}

describe('theme bootstrap script', () => {
    it('uses the OS dark preference when storage access throws', () => {
        const dataset = runBootstrap({storageThrows: true, prefersDark: true})
        assert.equal(dataset.theme, 'dark')
        assert.equal(dataset.colorScheme, 'dark')
    })

    it('uses light when storage access throws and OS prefers light', () => {
        const dataset = runBootstrap({storageThrows: true, prefersDark: false})
        assert.equal(dataset.theme, 'light')
        assert.equal(dataset.colorScheme, 'light')
    })

    it('honors a valid stored preference over the OS preference', () => {
        const storedDark = runBootstrap({stored: 'dark', prefersDark: false})
        assert.equal(storedDark.theme, 'dark')
        assert.equal(storedDark.colorScheme, 'dark')

        const storedLight = runBootstrap({stored: 'light', prefersDark: true})
        assert.equal(storedLight.theme, 'light')
        assert.equal(storedLight.colorScheme, 'light')
    })
})
