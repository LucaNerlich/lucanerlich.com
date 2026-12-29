import { readFile } from 'node:fs/promises'
import type { LoadHook, ResolveHook } from 'node:module'
import { fileURLToPath } from 'node:url'

/** Lets Node tests import extensionless modules and TSX components. */
export const resolve: ResolveHook = async (specifier, context, next) => {
  if (specifier.startsWith('.') && !/\.\w+$/.test(specifier)) {
    try {
      return await next(`${specifier}.ts`, context)
    } catch {
      return next(`${specifier}.tsx`, context)
    }
  }
  return next(specifier, context)
}

export const load: LoadHook = async (url, context, next) => {
  if (url.endsWith('.css')) {
    const source = 'export default new Proxy({}, { get: (_, key) => String(key) })'
    return { format: 'module', source, shortCircuit: true }
  }
  if (!url.endsWith('.tsx')) return next(url, context)
  const file = fileURLToPath(url)
  const { transformWithOxc } = await import('vite')
  const { code } = await transformWithOxc(await readFile(file, 'utf8'), file, { lang: 'tsx' })
  return { format: 'module', source: code, shortCircuit: true }
}
