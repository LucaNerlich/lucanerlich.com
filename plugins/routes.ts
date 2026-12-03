/**
 * Public docs routes always use a leading and trailing slash
 * (`/` for the site root).
 */
export function normalizeRoute(value: string, source = 'route'): string {
  const trimmed = value.trim()
  if (!trimmed) {
    throw new Error(`[docs] ${source}: route must not be empty`)
  }

  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
    throw new Error(`[docs] ${source}: route must be a site path, got "${value}"`)
  }

  let route = trimmed.replace(/\\/g, '/').replace(/\/{2,}/g, '/')
  if (!route.startsWith('/')) route = `/${route}`
  if (route !== '/' && !route.endsWith('/')) {
    route = `${route}/`
  }

  if (route !== '/' && !/^\/(?:[A-Za-z0-9._~-]+\/)+$/.test(route)) {
    throw new Error(
      `[docs] ${source}: invalid route "${value}" (use path segments like /foo/bar/)`,
    )
  }

  return route
}

/** Filesystem-relative path (no extension) → trailing-slash route. */
export function routeFromFilePath(relNoExt: string, isIndex: boolean): string {
  const parts = relNoExt === '' ? [] : relNoExt.split('/')
  const segments = isIndex ? parts.slice(0, -1) : parts
  return segments.length > 0 ? `/${segments.join('/')}/` : '/'
}
