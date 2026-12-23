// Resolve extensionless relative imports to `.ts`/`.tsx` for Node's test
// runner. Bundlers resolve bare `./foo` paths; Node ESM does not, so tests
// need this thin hook. TSX files are transformed with Vite's Oxc transform and
// CSS imports return a harmless class-name proxy so DOM component tests run.

import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

export async function resolve(specifier, context, nextResolve) {
    if (
        (specifier.startsWith('./') || specifier.startsWith('../')) &&
        !/\.[cm]?[jt]sx?$/.test(specifier)
    ) {
        for (const ext of ['.ts', '.tsx']) {
            try {
                return await nextResolve(`${specifier}${ext}`, context)
            } catch {
                // try the next extension
            }
        }
    }
    return nextResolve(specifier, context)
}

export async function load(url, context, nextLoad) {
    if (url.endsWith('.css')) {
        return {
            format: 'module',
            source:
                'export default new Proxy({}, { get: (_, key) => String(key) });\n',
            shortCircuit: true,
        }
    }
    if (url.endsWith('.tsx')) {
        const filename = fileURLToPath(url)
        const source = await readFile(filename, 'utf8')
        const { transformWithOxc } = await import('vite')
        const result = await transformWithOxc(source, filename, { lang: 'tsx' })
        return { format: 'module', source: result.code, shortCircuit: true }
    }
    return nextLoad(url, context)
}
