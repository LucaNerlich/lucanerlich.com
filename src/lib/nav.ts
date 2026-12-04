import type { NavNode, NavPage } from './content'

export function flattenNav(nodes: NavNode[]): NavPage[] {
  const pages: NavPage[] = []
  for (const node of nodes) {
    if (node.type === 'page') pages.push(node)
    else pages.push(...flattenNav(node.children))
  }
  return pages
}

export function allFolderIds(nodes: NavNode[]): string[] {
  const ids: string[] = []
  for (const node of nodes) {
    if (node.type === 'folder') {
      ids.push(node.id)
      ids.push(...allFolderIds(node.children))
    }
  }
  return ids
}

export function ancestorFolderIds(nodes: NavNode[], route: string): string[] {
  const result: string[] = []

  const walk = (items: NavNode[]): boolean => {
    for (const node of items) {
      if (node.type === 'page' && node.route === route) return true
      if (node.type === 'folder') {
        if (walk(node.children)) {
          result.unshift(node.id)
          return true
        }
      }
    }
    return false
  }

  walk(nodes)
  return result
}

/** Folder ids marked `expanded: true` in their config.yaml. */
export function defaultExpandedFolderIds(nodes: NavNode[]): string[] {
  const ids: string[] = []
  for (const node of nodes) {
    if (node.type === 'folder') {
      if (node.expanded) ids.push(node.id)
      ids.push(...defaultExpandedFolderIds(node.children))
    }
  }
  return ids
}

/**
 * Folders at every nesting level start collapsed except:
 * - ancestors of the current route (so the active page is visible)
 * - folders with `expanded: true` in config.yaml (that folder only — not descendants)
 *
 * Pass an empty route for shared SSI chrome (no active page).
 */
export function initialCollapsedFolders(nodes: NavNode[], route: string): Set<string> {
  const open = new Set([
    ...ancestorFolderIds(nodes, route),
    ...defaultExpandedFolderIds(nodes),
  ])
  return new Set(allFolderIds(nodes).filter((id) => !open.has(id)))
}
