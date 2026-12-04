import { BookIcon, MenuIcon, MoonIcon, SearchIcon, SunIcon } from './Icons'

interface TopbarProps {
  siteTitle: string
  scheme: 'light' | 'dark'
  onOpenSidebar: () => void
  onOpenSearch: () => void
  onToggleScheme: () => void
}

export default function Topbar({
  siteTitle,
  scheme,
  onOpenSidebar,
  onOpenSearch,
  onToggleScheme,
}: TopbarProps) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="mobile-menu">
          <button
            type="button"
            className="icon-button"
            aria-label="Open navigation"
            onClick={onOpenSidebar}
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
        onClick={onOpenSearch}
        aria-label="Search documentation"
      >
        <SearchIcon className="search-trigger-icon" />
        <span className="search-trigger-label">Search documentation</span>
        <kbd className="search-trigger-kbd">⌘ K</kbd>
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
