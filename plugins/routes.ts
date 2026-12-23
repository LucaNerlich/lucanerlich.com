/**
 * Public docs routes use a leading slash and no trailing slash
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
  if (route !== '/') {
    route = route.replace(/\/+$/, '')
  }

  if (route.split('/').some((segment) => segment === '.' || segment === '..')) {
    throw new Error(
      `[docs] ${source}: route "${value}" must not contain "." or ".." segments`,
    )
  }

  if (route !== '/' && !/^\/(?:[A-Za-z0-9._~-]+)(?:\/[A-Za-z0-9._~-]+)*$/.test(route)) {
    throw new Error(
      `[docs] ${source}: invalid route "${value}" (use path segments like /foo/bar)`,
    )
  }

  return route
}

/** Filesystem-relative path (no extension) → public route (no trailing slash). */
export function routeFromFilePath(relNoExt: string, isIndex: boolean): string {
  const parts = relNoExt === '' ? [] : relNoExt.split('/')
  const segments = isIndex ? parts.slice(0, -1) : parts
  return segments.length > 0 ? `/${segments.join('/')}` : '/'
}

/** Resolve the public route for a page, validating slug or filesystem path. */
export function resolvePageRoute(pathRoute: string, rel: string, slug?: string): string {
  return slug
    ? normalizeRoute(slug, `${rel} slug`)
    : normalizeRoute(pathRoute, `${rel} path (set a slug or rename the file)`)
}
