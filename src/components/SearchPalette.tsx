import '@react-spectrum/s2/page.css'
import { Provider } from '@react-spectrum/s2/Provider'
import { SearchField } from '@react-spectrum/s2/SearchField'
import { style } from '@react-spectrum/s2/style' with { type: 'macro' }
import Fuse from 'fuse.js'
import { useEffect, useMemo, useState } from 'react'
import type { FuseResult, FuseResultMatch } from 'fuse.js'
import type { KeyboardEvent, ReactNode } from 'react'
import type { NavNode, SearchItem } from '../lib/content'
import { flattenNav } from '../lib/nav'
import { loadSearchIndex } from '../lib/search-index'
import { SearchIcon } from './Icons'

interface SearchPaletteProps {
  open: boolean
  nav: NavNode[]
  hasToc?: boolean
  onClose: () => void
  navigate: (to: string) => void
}

const SNIPPET_LENGTH = 170

export default function SearchPalette({ open, nav, hasToc = false, onClose, navigate }: SearchPaletteProps) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [items, setItems] = useState<SearchItem[] | null>(null)
  const [failed, setFailed] = useState(false)
  const suggestions = useMemo(() => flattenNav(nav).slice(0, 8), [nav])

  useEffect(() => {
    if (!open || items) return

    let cancelled = false
    loadSearchIndex()
      .then((next) => {
        if (!cancelled) setItems(next)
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
                          {snippetFromMatches(result)}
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

/** Build a highlighted snippet from Fuse `includeMatches` indices on `text`. */
export function snippetFromMatches(result: FuseResult<SearchItem>): ReactNode {
  const flat = (result.item.text ?? '').replace(/\s+/g, ' ').trim()
  if (!flat) return ''

  const textMatch = result.matches?.find((match) => match.key === 'text')
  const indices = textMatch?.indices
  if (!indices?.length) {
    return flat.length > SNIPPET_LENGTH ? `${flat.slice(0, SNIPPET_LENGTH)}…` : flat
  }

  const window = snippetWindow(flat.length, indices[0], SNIPPET_LENGTH)
  return renderHighlightedSlice(flat, window.start, window.end, indices)
}

function snippetWindow(
  length: number,
  firstMatch: readonly [number, number],
  size: number,
): { start: number; end: number } {
  const [matchStart, matchEnd] = firstMatch
  const matchLen = matchEnd - matchStart + 1
  let start = Math.max(0, matchStart - Math.floor((size - matchLen) / 2))
  let end = Math.min(length, start + size)
  if (end - start < size) start = Math.max(0, end - size)
  return { start, end }
}

function renderHighlightedSlice(
  text: string,
  start: number,
  end: number,
  indices: NonNullable<FuseResultMatch['indices']>,
): ReactNode {
  const slice = text.slice(start, end)
  const parts: ReactNode[] = []
  let cursor = 0

  for (const [absStart, absEnd] of indices) {
    if (absEnd < start || absStart >= end) continue
    const relStart = Math.max(0, absStart - start)
    const relEnd = Math.min(slice.length - 1, absEnd - start)
    if (relStart > cursor) {
      parts.push(slice.slice(cursor, relStart))
    }
    parts.push(
      <mark key={`${relStart}-${relEnd}`}>{slice.slice(relStart, relEnd + 1)}</mark>,
    )
    cursor = relEnd + 1
  }
  if (cursor < slice.length) parts.push(slice.slice(cursor))

  return (
    <>
      {start > 0 ? '…' : ''}
      {parts}
      {end < text.length ? '…' : ''}
    </>
  )
}
