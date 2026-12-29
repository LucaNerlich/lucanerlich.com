import Fuse from 'fuse.js'
import { useEffect, useRef, useState } from 'react'
import type { FuseResult, FuseResultMatch } from 'fuse.js'
import type { KeyboardEvent, ReactNode } from 'react'
import type { NavNode, SearchItem } from '../lib/content'
import { flattenNav } from '../lib/nav'
import { loadSearchIndex } from '../lib/search-index'
import { CloseIcon, SearchIcon } from './Icons'

interface SearchPaletteProps {
  nav: NavNode[]
  onClose: () => void
  navigate: (to: string) => void
}

const SNIPPET_LENGTH = 170

export default function SearchPalette({ nav, onClose, navigate }: SearchPaletteProps) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [fuse, setFuse] = useState<Fuse<SearchItem> | null>(null)
  const [failed, setFailed] = useState(false)
  const suggestions = flattenNav(nav).slice(0, 8)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    if (fuse) return

    let cancelled = false
    loadSearchIndex()
      .then((next) => {
        if (!cancelled) setFuse(createFuse(next))
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })

    return () => {
      cancelled = true
    }
  }, [fuse])

  useEffect(() => {
    document.getElementById(`search-result-${active}`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const trimmed = query.trim()
  const results = fuse && trimmed ? fuse.search(trimmed).slice(0, 24) : []

  const updateQuery = (value: string) => {
    setQuery(value)
    setActive(0)
  }

  const jump = (to: string) => {
    navigate(to)
    onClose()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' && query) {
      event.preventDefault()
      event.stopPropagation()
      updateQuery('')
      return
    }
    if (!trimmed || results.length === 0) return
    if (event.key === 'Enter' && event.target !== inputRef.current) return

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

  return (
    <>
      <div className="search-palette-input" onKeyDown={onKeyDown}>
        <div className="search-field">
          <SearchIcon className="search-field-icon" />
          <input
            ref={inputRef}
            type="search"
            aria-label="Search documentation"
            placeholder="Search documentation..."
            autoComplete="off"
            value={query}
            onChange={(event) => updateQuery(event.target.value)}
          />
          {query && (
            <button
              type="button"
              className="search-field-clear"
              aria-label="Clear search"
              tabIndex={-1}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                updateQuery('')
                inputRef.current?.focus()
              }}
            >
              <CloseIcon width={14} height={14} />
            </button>
          )}
        </div>
        <kbd className="key-hint">Esc</kbd>
      </div>

      <div className="search-palette-body">
        {trimmed ? (
          failed ? (
            <p className="search-message">
              The search index could not be loaded. Try refreshing the page.
            </p>
          ) : !fuse ? (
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
    </>
  )
}

function createFuse(items: SearchItem[]): Fuse<SearchItem> {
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
}

/** Build a highlighted snippet from Fuse `includeMatches` indices on `text`. */
function snippetFromMatches(result: FuseResult<SearchItem>): ReactNode {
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
