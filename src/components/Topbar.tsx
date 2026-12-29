import { useEffect, useState } from 'react'
import { prefetchSearchIndex } from '../lib/search-index'
import { BookIcon, MenuIcon, MoonIcon, SearchIcon, SunIcon } from './Icons'

interface TopbarProps {
  siteTitle: string
  scheme: 'light' | 'dark'
  onOpenSidebar: (trigger: HTMLElement) => void
  onOpenSearch: (trigger: HTMLElement) => void
  onPrefetchSearch: () => void
  onToggleScheme: () => void
}

function isApplePlatform(): boolean {
  if (typeof navigator === 'undefined') return false
  const platform = navigator.platform || ''
  if (/Mac|iPhone|iPad|iPod/i.test(platform)) return true
  // Chromium may report empty platform; fall back to userAgent.
  return /Mac OS X|iPhone|iPad|iPod/i.test(navigator.userAgent || '')
}

export default function Topbar({
  siteTitle,
  scheme,
  onOpenSidebar,
  onOpenSearch,
  onPrefetchSearch,
  onToggleScheme,
}: TopbarProps) {
  // Neutral until mount so SSR HTML matches the first client paint.
  const [modKey, setModKey] = useState('Ctrl')

  useEffect(() => {
    setModKey(isApplePlatform() ? '⌘' : 'Ctrl')
  }, [])

  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="mobile-menu">
          <button
            type="button"
            className="icon-button"
            aria-label="Open navigation"
            onClick={(event) => onOpenSidebar(event.currentTarget)}
          >
            <MenuIcon />
          </button>
        </div>
        <a className="brand" href="/">
          <span className="brand-mark">
            <BookIcon width={20} height={20} />
          </span>
          <span className="brand-title">{siteTitle}</span>
        </a>
      </div>

      <button
        type="button"
        className="search-trigger"
        onClick={(event) => onOpenSearch(event.currentTarget)}
        onMouseEnter={() => {
          prefetchSearchIndex()
          onPrefetchSearch()
        }}
        onFocus={() => {
          prefetchSearchIndex()
          onPrefetchSearch()
        }}
        aria-label="Search documentation"
      >
        <SearchIcon className="search-trigger-icon" />
        <span className="search-trigger-label">Search documentation</span>
        <kbd className="search-trigger-kbd">{modKey} K</kbd>
      </button>

      <div className="topbar-right">
        <button
          type="button"
          className="icon-button"
          aria-label={scheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          onClick={onToggleScheme}
        >
          {scheme === 'dark' ? <SunIcon /> : <MoonIcon />}
        </button>
      </div>
    </header>
  )
}
