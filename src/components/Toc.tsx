import { useEffect, useId, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { TocHeading } from '../lib/content'
import { CloseIcon, ListIcon } from './Icons'

interface TocProps {
  headings: TocHeading[]
}

const MOBILE_TOC_QUERY = '(max-width: 1180px)'

interface VisualViewportBoxOptions {
  /** Gap from the visual viewport bottom (and sides when maxWidth is set). */
  inset: number
  /** Cap width (panel). Omit to span the full visual viewport width (dock). */
  maxWidth?: number
}

/**
 * Keep fixed chrome inside the visual viewport. On mobile, horizontal page
 * overflow expands the layout viewport; CSS `position: fixed; bottom: …`
 * then sits below the visible screen until the user scrolls.
 */
function useVisualViewportBox(
  ref: RefObject<HTMLElement | null>,
  enabled: boolean,
  { inset, maxWidth }: VisualViewportBoxOptions,
) {
  useEffect(() => {
    if (!enabled) return

    const el = ref.current
    const vv = window.visualViewport
    if (!el || !vv) return

    const sync = () => {
      const bottom = Math.max(0, window.innerHeight - vv.offsetTop - vv.height) + inset
      const available = Math.max(0, vv.width - (maxWidth === undefined ? 0 : inset * 2))
      const width = maxWidth === undefined ? vv.width : Math.min(maxWidth, available)
      const left =
        maxWidth === undefined
          ? vv.offsetLeft
          : vv.offsetLeft + Math.max(inset, (vv.width - width) / 2)

      el.style.left = `${left}px`
      el.style.width = `${width}px`
      el.style.bottom = `${bottom}px`
      el.style.right = 'auto'
      el.style.maxWidth = `${width}px`
    }

    sync()
    vv.addEventListener('resize', sync)
    vv.addEventListener('scroll', sync)
    window.addEventListener('scroll', sync, true)
    return () => {
      vv.removeEventListener('resize', sync)
      vv.removeEventListener('scroll', sync)
      window.removeEventListener('scroll', sync, true)
      el.style.left = ''
      el.style.width = ''
      el.style.bottom = ''
      el.style.right = ''
      el.style.maxWidth = ''
    }
  }, [enabled, inset, maxWidth, ref])
}

export default function Toc({ headings }: TocProps) {
  const [activeId, setActiveId] = useState(headings[0]?.id ?? '')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [mobileViewport, setMobileViewport] = useState(false)
  const panelId = useId()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const dockRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const restoreTriggerFocusRef = useRef(false)

  useEffect(() => {
    const media = window.matchMedia(MOBILE_TOC_QUERY)
    const sync = () => setMobileViewport(media.matches)
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])

  useVisualViewportBox(dockRef, mobileViewport && !mobileOpen, { inset: 20 })
  useVisualViewportBox(panelRef, mobileViewport && mobileOpen, {
    inset: 12,
    maxWidth: 420,
  })

  useEffect(() => {
    if (headings.length === 0) return

    const spyOffset = 96
    let frame = 0
    const pickActiveFromDocument = () => {
      // Re-query each pass: same-page hash navigations can remount article HTML
      // and leave previously captured heading nodes disconnected.
      const viewportOffset = window.visualViewport?.offsetTop ?? 0
      let current = headings[0]?.id ?? ''
      let found = false
      for (const heading of headings) {
        const element = document.getElementById(heading.id)
        if (!element?.isConnected) continue
        found = true
        const top = element.getBoundingClientRect().top - viewportOffset
        if (top <= spyOffset) {
          current = heading.id
        }
      }
      if (found && current) setActiveId(current)
    }

    const onScroll = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(pickActiveFromDocument)
    }

    pickActiveFromDocument()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.visualViewport?.addEventListener('scroll', onScroll)
    window.visualViewport?.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.visualViewport?.removeEventListener('scroll', onScroll)
      window.visualViewport?.removeEventListener('resize', onScroll)
    }
  }, [headings])

  useEffect(() => {
    setMobileOpen(false)
    setActiveId(headings[0]?.id ?? '')
  }, [headings])

  useEffect(() => {
    if (!mobileOpen) {
      if (restoreTriggerFocusRef.current) {
        restoreTriggerFocusRef.current = false
        triggerRef.current?.focus()
      }
      return
    }

    closeRef.current?.focus()
    const activeLink = panelRef.current?.querySelector<HTMLElement>(
      '.toc-item a.is-active',
    )
    activeLink?.scrollIntoView({ block: 'nearest' })

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        restoreTriggerFocusRef.current = true
        setMobileOpen(false)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [mobileOpen])

  const closeMobile = (restoreTriggerFocus: boolean) => {
    restoreTriggerFocusRef.current = restoreTriggerFocus
    setMobileOpen(false)
  }

  const list = (onNavigate?: () => void) => (
    <ul className="toc-list">
      {headings.map((heading) => (
        <li key={heading.id} className={`toc-item toc-depth-${heading.depth}`}>
          <a
            href={`#${heading.id}`}
            className={heading.id === activeId ? 'is-active' : undefined}
            onClick={() => {
              setActiveId(heading.id)
              onNavigate?.()
            }}
          >
            {heading.text}
          </a>
        </li>
      ))}
    </ul>
  )

  return (
    <>
      <aside className="toc toc-rail" aria-label="On this page">
        <p className="toc-title">On this page</p>
        {list()}
      </aside>

      <div className={`toc-mobile${mobileOpen ? ' is-open' : ''}`}>
        <div ref={dockRef} className="toc-mobile-dock">
          <button
            ref={triggerRef}
            type="button"
            className="toc-mobile-trigger"
            aria-expanded={mobileOpen}
            aria-controls={panelId}
            aria-haspopup="dialog"
            onClick={() => setMobileOpen((open) => !open)}
          >
            <ListIcon className="toc-mobile-trigger-icon" />
            <span>On this page</span>
          </button>
        </div>

        {mobileOpen ? (
          <>
            <button
              type="button"
              className="toc-mobile-scrim"
              aria-label="Close on this page"
              tabIndex={-1}
              onClick={() => closeMobile(true)}
            />
            <div
              ref={panelRef}
              id={panelId}
              className="toc-mobile-panel"
              role="dialog"
              aria-modal="true"
              aria-label="On this page"
            >
              <div className="toc-mobile-header">
                <p className="toc-title">On this page</p>
                <button
                  ref={closeRef}
                  type="button"
                  className="icon-button"
                  aria-label="Close on this page"
                  onClick={() => closeMobile(true)}
                >
                  <CloseIcon />
                </button>
              </div>
              <nav className="toc-mobile-nav" aria-label="On this page">
                {list(() => closeMobile(false))}
              </nav>
            </div>
          </>
        ) : null}
      </div>
    </>
  )
}
