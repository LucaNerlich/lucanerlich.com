import path from 'node:path'

/** True when `file` stays inside `root` (including `root` itself). */
export function isInsideDir(root: string, file: string): boolean {
  const rel = path.relative(root, file)
  if (rel === '') return true
  return rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel)
}
