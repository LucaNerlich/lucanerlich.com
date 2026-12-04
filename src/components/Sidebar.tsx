import { useEffect, useState } from 'react'
import type { NavNode } from '../lib/content'
import { ancestorFolderIds, initialCollapsedFolders } from '../lib/nav'
import { ChevronIcon, CloseIcon } from './Icons'

const STORAGE_KEY = 'docs-collapsed-folders'

interface SidebarProps {
  nav: NavNode[]
  currentRoute: string
  open: boolean
  onClose: () => void
}

export default function Sidebar({ nav, currentRoute, open, onClose }: SidebarProps) {
  // Keep the aside chrome in prerendered HTML for layout, but mount the nav
  // tree only after hydration so every page does not duplicate the full tree.
  const [tree, setTree] = useState<{ collapsed: Set<string> } | null>(null)
  const activeFolders = new Set(ancestorFolderIds(nav, currentRoute))

  useEffect(() => {
    const next = initialCollapsedFolders(nav, currentRoute)
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed: unknown = JSON.parse(raw)
        if (Array.isArray(parsed)) {
          for (const id of parsed) {
            if (typeof id === 'string') next.add(id)
          }
        }
      }
    } catch {
      // Ignore malformed or unavailable storage.
    }

    for (const id of ancestorFolderIds(nav, currentRoute)) {
      next.delete(id)
    }
    setTree({ collapsed: next })
  }, [nav, currentRoute])

  const toggleFolder = (id: string) => {
    setTree((previous) => {
      const collapsed = new Set(previous?.collapsed ?? [])
      if (collapsed.has(id)) collapsed.delete(id)
      else collapsed.add(id)
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify([...collapsed]))
      } catch {
        // Ignore unavailable storage.
      }
      return { collapsed }
    })
  }

  return (
    <>
      <button
        type="button"
        className={`sidebar-scrim${open ? ' is-open' : ''}`}
        aria-label="Close navigation"
        aria-hidden={!open}
        tabIndex={-1}
        onClick={onClose}
      />
      <aside className={`sidebar${open ? ' is-open' : ''}`} aria-label="Documentation navigation">
        <div className="sidebar-mobile-header">
          <span>Navigation</span>
          <button type="button" className="icon-button" aria-label="Close navigation" onClick={onClose}>
            <CloseIcon />
          </button>
        </div>

        <nav className="sidebar-nav" aria-busy={tree ? undefined : true}>
          {!tree ? (
            <div className="sidebar-nav-pending" aria-hidden="true" />
          ) : nav.length === 0 ? (
            <p className="sidebar-empty">No pages yet.</p>
          ) : (
            <ul className="nav-list nav-list-root">
              {nav.map((node) => (
                <NavNodeView
                  key={node.id}
                  node={node}
                  currentRoute={currentRoute}
                  activeFolders={activeFolders}
                  collapsed={tree.collapsed}
                  onToggle={toggleFolder}
                  onNavigate={onClose}
                />
              ))}
            </ul>
          )}
        </nav>
      </aside>
    </>
  )
}

interface NavNodeViewProps {
  node: NavNode
  currentRoute: string
  activeFolders: Set<string>
  collapsed: Set<string>
  onToggle: (id: string) => void
  onNavigate: () => void
}

function NavNodeView({
  node,
  currentRoute,
  activeFolders,
  collapsed,
  onToggle,
  onNavigate,
}: NavNodeViewProps) {
  if (node.type === 'page') {
    const active = node.route === currentRoute
    return (
      <li className="nav-item">
        <a
          className={`nav-link${active ? ' is-active' : ''}`}
          href={node.route}
          aria-current={active ? 'page' : undefined}
          onClick={onNavigate}
        >
          {node.title}
        </a>
      </li>
    )
  }

  const expanded = !collapsed.has(node.id)
  const active = activeFolders.has(node.id)

  return (
    <li className="nav-item">
      <button
        type="button"
        className={`nav-folder${active ? ' is-active' : ''}`}
        aria-expanded={expanded}
        onClick={() => onToggle(node.id)}
      >
        <ChevronIcon className={`nav-chevron${expanded ? ' is-expanded' : ''}`} />
        <span>{node.title}</span>
      </button>
      {expanded && (
        <ul className="nav-list">
          {node.children.map((child) => (
            <NavNodeView
              key={child.id}
              node={child}
              currentRoute={currentRoute}
              activeFolders={activeFolders}
              collapsed={collapsed}
              onToggle={onToggle}
              onNavigate={onNavigate}
            />
          ))}
        </ul>
      )}
    </li>
  )
}
