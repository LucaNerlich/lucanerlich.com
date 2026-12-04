import type { NavNode, NavPage } from './content'

export function flattenNav(nodes: NavNode[]): NavPage[] {
  const pages: NavPage[] = []
  for (const node of nodes) {
    if (node.type === 'page') {
      pages.push(node)
    } else {
      if (node.route) {
        pages.push({
          type: 'page',
          id: node.id,
          title: node.title,
          route: node.route,
        })
      }
      pages.push(...flattenNav(node.children))
    }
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

/**
 * Folder ids to open for a folder index route: the folder itself plus every
 * ancestor folder, so its landing page is visible in the sidebar.
 */
export function folderIdsForRoute(nodes: NavNode[], route: string): string[] {
  if (!route) return []

  const walk = (items: NavNode[], ancestors: string[]): string[] | null => {
    for (const node of items) {
      if (node.type !== 'folder') continue
      const path = [...ancestors, node.id]
      if (node.route === route) return path
      const found = walk(node.children, path)
      if (found) return found
    }
    return null
  }

  return walk(nodes, []) ?? []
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
    ...folderIdsForRoute(nodes, route),
    ...defaultExpandedFolderIds(nodes),
  ])
  return new Set(allFolderIds(nodes).filter((id) => !open.has(id)))
}
