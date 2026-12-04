import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import type { NavNode } from '../lib/content'
import { ancestorFolderIds, initialCollapsedFolders } from '../lib/nav'
import { ChevronIcon, CloseIcon } from './Icons'

/** v2: all nesting levels default collapsed; ignore pre-collapse-default prefs. */
const STORAGE_KEY = 'docs-collapsed-folders-v2'

interface SidebarProps {
  nav: NavNode[]
  currentRoute: string
  open: boolean
  onClose: () => void
}

/**
 * Shared SSI chrome ships the full nav tree once (folders collapsed by default,
 * except config `expanded: true`; no active route). First paint / hydrate must
 * match that markup; personalization (active link + collapse prefs) runs after mount.
 */
export default function Sidebar({ nav, currentRoute, open, onClose }: SidebarProps) {
  const [personalized, setPersonalized] = useState(false)
  const [collapsed, setCollapsed] = useState<Set<string>>(() =>
    initialCollapsedFolders(nav, ''),
  )

  useEffect(() => {
    let next = initialCollapsedFolders(nav, currentRoute)
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed: unknown = JSON.parse(raw)
        if (Array.isArray(parsed)) {
          // Prefer the user's stored collapse set when present.
          next = new Set()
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
    setCollapsed(next)
    setPersonalized(true)
  }, [nav, currentRoute])

  const toggleFolder = (id: string) => {
    setCollapsed((previous) => {
      const next = new Set(previous)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]))
      } catch {
        // Ignore unavailable storage.
      }
      return next
    })
  }

  const activeRoute = personalized ? currentRoute : ''
  const activeFolders = personalized
    ? new Set(ancestorFolderIds(nav, currentRoute))
    : new Set<string>()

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

        <nav className="sidebar-nav">
          {nav.length === 0 ? (
            <p className="sidebar-empty">No pages yet.</p>
          ) : (
            <ul className="nav-list nav-list-root">
              {nav.map((node) => (
                <NavNodeView
                  key={node.id}
                  node={node}
                  currentRoute={activeRoute}
                  activeFolders={activeFolders}
                  collapsed={collapsed}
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
        style={
          node.color
            ? ({ '--nav-folder-color': node.color } as CSSProperties)
            : undefined
        }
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
