/** Canonical browser pathname: `/` or `/foo/bar` (no trailing slash). */
export function normalizePath(pathname: string): string {
  if (!pathname || pathname === '/') return '/'
  return pathname.replace(/\/+$/, '') || '/'
}
