import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import type { NavNode } from '../lib/content'
import {
  ancestorFolderIds,
  folderIdsForRoute,
  initialCollapsedFolders,
} from '../lib/nav'
import { getStorage, setStorage } from '../lib/storage'
import { useModalFocus } from '../lib/useModalFocus'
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
  const [mobileViewport, setMobileViewport] = useState(false)
  const asideRef = useRef<HTMLElement>(null)
  useModalFocus(open && mobileViewport, asideRef, onClose)

  useEffect(() => {
    const media = window.matchMedia('(max-width: 1024px)')
    const sync = () => {
      setMobileViewport(media.matches)
      if (!media.matches) onClose()
    }
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    let next = initialCollapsedFolders(nav, currentRoute)
    try {
      const raw = getStorage(STORAGE_KEY)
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
      // Ignore malformed storage.
    }

    for (const id of [
      ...ancestorFolderIds(nav, currentRoute),
      ...folderIdsForRoute(nav, currentRoute),
    ]) {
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
      setStorage(STORAGE_KEY, JSON.stringify([...next]))
      return next
    })
  }

  const activeRoute = personalized ? currentRoute : ''
  const activeFolders = personalized
    ? new Set([
        ...ancestorFolderIds(nav, currentRoute),
        ...folderIdsForRoute(nav, currentRoute),
      ])
    : new Set<string>()

  return (
    <>
      <button
        type="button"
        className={`sidebar-scrim${open ? ' is-open' : ''}`}
        aria-label="Close navigation"
        aria-hidden={!open}
        data-modal-backdrop
        tabIndex={-1}
        onClick={onClose}
      />
      <aside ref={asideRef} className={`sidebar${open ? ' is-open' : ''}`} aria-label="Documentation navigation">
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
          style={
            node.color
              ? ({ '--nav-folder-color': node.color } as CSSProperties)
              : undefined
          }
          onClick={onNavigate}
        >
          {node.title}
        </a>
      </li>
    )
  }

  const expanded = !collapsed.has(node.id)
  const active =
    activeFolders.has(node.id) ||
    (node.route !== undefined && node.route === currentRoute)
  const hasChildren = node.children.length > 0
  const folderStyle = node.color
    ? ({ '--nav-folder-color': node.color } as CSSProperties)
    : undefined
  const childList = expanded && hasChildren && (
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
  )

  if (node.route) {
    return (
      <li className="nav-item">
        <div
          className={`nav-folder-row${active ? ' is-active' : ''}`}
          style={folderStyle}
        >
          {hasChildren ? (
            <button
              type="button"
              className="nav-folder-toggle"
              aria-expanded={expanded}
              aria-label={`${expanded ? 'Collapse' : 'Expand'} ${node.title}`}
              onClick={() => onToggle(node.id)}
            >
              <ChevronIcon className={`nav-chevron${expanded ? ' is-expanded' : ''}`} />
            </button>
          ) : (
            <span className="nav-folder-spacer" aria-hidden="true" />
          )}
          <a
            className="nav-folder-link"
            href={node.route}
            aria-current={node.route === currentRoute ? 'page' : undefined}
            onClick={onNavigate}
          >
            {node.title}
          </a>
        </div>
        {childList}
      </li>
    )
  }

  return (
    <li className="nav-item">
      <button
        type="button"
        className={`nav-folder${active ? ' is-active' : ''}`}
        aria-expanded={expanded}
        style={folderStyle}
        onClick={() => onToggle(node.id)}
      >
        <ChevronIcon className={`nav-chevron${expanded ? ' is-expanded' : ''}`} />
        <span>{node.title}</span>
      </button>
      {childList}
    </li>
  )
}
