import '@react-spectrum/s2/page.css'
import { Provider } from '@react-spectrum/s2/Provider'
import { SearchField } from '@react-spectrum/s2/SearchField'
import { style } from '@react-spectrum/s2/style' with { type: 'macro' }
import Fuse from 'fuse.js'
import { useEffect, useMemo, useState } from 'react'
import type { FuseResult } from 'fuse.js'
import type { KeyboardEvent } from 'react'
import type { NavNode, SearchIndex, SearchItem } from '../lib/content'
import { flattenNav } from '../lib/nav'
import { SearchIcon } from './Icons'

interface SearchPaletteProps {
  open: boolean
  nav: NavNode[]
  hasToc?: boolean
  onClose: () => void
  navigate: (to: string) => void
}

let cachedItems: SearchItem[] | null = null

export default function SearchPalette({ open, nav, hasToc = false, onClose, navigate }: SearchPaletteProps) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [items, setItems] = useState<SearchItem[] | null>(cachedItems)
  const [failed, setFailed] = useState(false)
  const suggestions = useMemo(() => flattenNav(nav).slice(0, 8), [nav])

  useEffect(() => {
    if (!open || items) return

    let cancelled = false
    fetch(`${import.meta.env.BASE_URL}search-index.json`)
      .then((response) => {
        if (!response.ok) throw new Error(`Search index request failed (${response.status})`)
        return response.json() as Promise<SearchIndex>
      })
      .then((index) => {
        cachedItems = index.items
        if (!cancelled) setItems(index.items)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })

    return () => {
      cancelled = true
    }
  }, [open, items])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  useEffect(() => {
    document.getElementById(`search-result-${active}`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const fuse = useMemo(() => {
    if (!items) return null
    return new Fuse(items, {
      keys: [
        { name: 'title', weight: 0.5 },
        { name: 'section', weight: 0.3 },
        { name: 'text', weight: 0.15 },
        { name: 'breadcrumb', weight: 0.05 },
      ],
      threshold: 0.36,
      ignoreLocation: true,
      minMatchCharLength: 2,
      includeMatches: true,
      includeScore: true,
    })
  }, [items])

  const trimmed = query.trim()
  const results = useMemo<FuseResult<SearchItem>[]>(() => {
    if (!fuse || !trimmed) return []
    return fuse.search(trimmed).slice(0, 24)
  }, [fuse, trimmed])

  const updateQuery = (value: string) => {
    setQuery(value)
    setActive(0)
  }

  const jump = (to: string) => {
    navigate(to)
    onClose()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!trimmed || results.length === 0) return

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((index) => (index + 1) % results.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((index) => (index - 1 + results.length) % results.length)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const item = results[active]?.item
      if (item) jump(item.route)
    }
  }

  if (!open) return null

  const colorScheme =
    typeof document !== 'undefined' && document.documentElement.dataset.colorScheme === 'dark'
      ? 'dark'
      : 'light'

  return (
    <Provider locale="en-US" colorScheme={colorScheme}>
      <div
        className={`search-overlay${hasToc ? ' has-toc' : ''}`}
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) onClose()
        }}
      >
        <div
          className="search-palette"
          role="dialog"
          aria-modal="true"
          aria-label="Search documentation"
        >
          <div className="search-palette-input" onKeyDown={onKeyDown}>
            <SearchField
              aria-label="Search documentation"
              placeholder="Search documentation..."
              value={query}
              onChange={updateQuery}
              autoFocus
              styles={style({ width: 'full', flexGrow: 1, flexShrink: 1 })}
            />
            <kbd className="key-hint">Esc</kbd>
          </div>

          <div className="search-palette-body">
            {trimmed ? (
              failed ? (
                <p className="search-message">
                  The search index could not be loaded. Try refreshing the page.
                </p>
              ) : !items ? (
                <p className="search-message">Loading search index...</p>
              ) : results.length === 0 ? (
                <div className="search-empty">
                  <SearchIcon className="search-empty-icon" />
                  <p>No results for “{trimmed}”.</p>
                  <span>Try a shorter word or a different phrase.</span>
                </div>
              ) : (
                <div className="search-results" role="listbox" aria-label="Search results">
                  {results.map((result, index) => {
                    const item = result.item
                    return (
                      <button
                        type="button"
                        role="option"
                        id={`search-result-${index}`}
                        key={item.id}
                        aria-selected={index === active}
                        className={`search-result${index === active ? ' is-active' : ''}`}
                        onMouseMove={() => setActive(index)}
                        onClick={() => jump(item.route)}
                      >
                        <span className="search-result-main">
                          <span className="search-result-title">{item.title}</span>
                          {item.section && item.section !== item.title && (
                            <span className="search-result-section">{item.section}</span>
                          )}
                        </span>
                        <span className="search-result-snippet">
                          {snippet(item.text, trimmed)}
                        </span>
                        {item.breadcrumb && (
                          <span className="search-result-breadcrumb">{item.breadcrumb}</span>
                        )}
                      </button>
                    )
                  })}
                </div>
              )
            ) : (
              <div className="search-suggestions">
                <p className="search-section-label">Suggested pages</p>
                <div className="search-suggestion-list">
                  {suggestions.map((page) => (
                    <button
                      type="button"
                      className="search-suggestion"
                      key={page.id}
                      onClick={() => jump(page.route)}
                    >
                      <span>{page.title}</span>
                      <span className="search-suggestion-route">{page.route}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="search-palette-footer">
            <span>
              <kbd>↑</kbd>
              <kbd>↓</kbd> to navigate
            </span>
            <span>
              <kbd>↵</kbd> to open
            </span>
            <span>
              <kbd>Esc</kbd> to close
            </span>
          </div>
        </div>
      </div>
    </Provider>
  )
}

function snippet(text: string, query: string): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  if (!flat) return ''

  const term = query.toLowerCase().split(/\s+/).find(Boolean)
  const index = term ? flat.toLowerCase().indexOf(term) : -1
  const length = 170

  if (index <= 0) {
    return flat.length > length ? `${flat.slice(0, length)}…` : flat
  }

  const start = Math.max(0, index - 48)
  const end = Math.min(flat.length, start + length)
  return `${start > 0 ? '…' : ''}${flat.slice(start, end)}${end < flat.length ? '…' : ''}`
}
