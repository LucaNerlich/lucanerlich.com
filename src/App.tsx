import { Component, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { createElement, type ComponentType } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { nav, pageMap, site } from 'virtual:docs'
import ContentLightbox from './components/ContentLightbox'
import Sidebar from './components/Sidebar'; import { createNavSequence } from './lib/navSequence'
import SiteFooter from './components/SiteFooter'
import Toc from './components/Toc'
import Topbar from './components/Topbar'
import { ArrowIcon, HomeIcon } from './components/Icons'
import { demoLoaders, isDemoName } from './demos/registry'
import { mountIslands } from './lib/mountIslands'
import type { DocsPage, NavPage } from './lib/content'
import { flattenNav } from './lib/nav'
import { planPopState } from './lib/popstate'
import { enhanceMermaidDiagrams } from './lib/mermaid-download'
import { ensurePageHtml, resolvePageHtml } from './lib/page-html'
import { normalizePath } from './lib/path'
import { createRetryableLazy } from './lib/retryableLazy'
import { useModalFocus } from './lib/useModalFocus'
import { getStorage, setStorage } from './lib/storage'
import { trackUmamiPageview } from './umami.ts'

const paletteLoader = createRetryableLazy(() => import('./components/SearchPalette'))
const createLazySearchPalette = paletteLoader.create

interface PaletteErrorBoundaryProps {
  onError: () => void
  children: ReactNode
}

class PaletteErrorBoundary extends Component<PaletteErrorBoundaryProps, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch() {
    this.props.onError()
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

function SearchLoading({
  showToc,
  onClose,
}: {
  showToc: boolean
  onClose: () => void
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  useModalFocus(true, panelRef, onClose)
  return (
    <div className={`search-overlay${showToc ? ' has-toc' : ''}`}>
      <div
        ref={panelRef}
        className="search-palette"
        role="dialog"
        aria-modal="true"
        aria-label="Search documentation"
        aria-busy="true"
      >
        <div className="search-palette-body">
          <p className="search-message" role="status">
            Loading search…
          </p>
          <button type="button" autoFocus onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

const flatPages = flattenNav(nav)

interface AppProps {
  initialPath?: string
}

interface RouteState {
  pathname: string
  hash: string
}

export default function App({ initialPath }: AppProps) {
  const [route, setRoute] = useState<RouteState>(() => initialRoute(initialPath))
  const routeRef = useRef(route)
  const navSeq = useRef(createNavSequence())
  const applyRoute = useCallback((next: RouteState) => {
    routeRef.current = next
    setRoute(next)
  }, [])
  const [searchOpen, setSearchOpen] = useState(false)
  const [SearchPalette, setSearchPalette] = useState(createLazySearchPalette)
  const [paletteError, setPaletteError] = useState(false)
  const palettePanelRef = useRef<HTMLDivElement>(null)
  useModalFocus(searchOpen && paletteError, palettePanelRef, () =>
    setSearchOpen(false),
  )
  const openSearch = useCallback(() => {
    setPaletteError(false)
    setSearchOpen(true)
  }, [])
  const prefetchSearchPalette = useCallback(() => {
    void paletteLoader.load().catch(() => {})
  }, [])
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [scheme, setScheme] = useState<'light' | 'dark'>('light')
  const [htmlVersion, setHtmlVersion] = useState(0)

  const page = pageMap[route.pathname]

  const navigate = useCallback((to: string) => {
    if (typeof window === 'undefined') return

    const url = new URL(to, window.location.href)
    if (url.origin !== window.location.origin) {
      window.location.assign(url.href)
      return
    }

    const pathname = normalizePath(url.pathname)
    const currentPath = normalizePath(window.location.pathname)
    const seq = navSeq.current.next()
    const finish = (bumpHtml: boolean) => {
      window.history.pushState(null, '', `${pathname}${url.search}${url.hash}`)
      applyRoute({ pathname, hash: url.hash })
      setSearchOpen(false)
      setSidebarOpen(false)
      if (bumpHtml) setHtmlVersion((value) => value + 1)
    }

    // Same-page hash jumps must not remount article HTML (TOC scroll spy + demos).
    if (pathname === currentPath && pageMap[pathname]) {
      finish(false)
      return
    }

    if (pageMap[pathname]) {
      void ensurePageHtml(pathname)
        .then(() => {
          if (navSeq.current.isCurrent(seq)) finish(true)
        })
        .catch(() => {
          if (navSeq.current.isCurrent(seq)) {
            window.location.assign(`${pathname}${url.search}${url.hash}`)
          }
        })
      return
    }

    finish(false)
  }, [applyRoute])

  useEffect(() => {
    if (typeof window === 'undefined') return

    const canonical = normalizePath(window.location.pathname)
    if (canonical !== window.location.pathname && pageMap[canonical]) {
      window.history.replaceState(
        null,
        '',
        `${canonical}${window.location.search}${window.location.hash}`,
      )
    }
  }, [])

  useEffect(() => {
    const onPopState = () => {
      const pathname = normalizePath(window.location.pathname)
      const hash = window.location.hash
      const plan = planPopState(
        routeRef.current,
        pathname,
        hash,
        Boolean(pageMap[pathname]),
      )
      const seq = navSeq.current.next()
      if (plan.kind === 'same') {
        if (plan.nextHash !== null) applyRoute({ pathname, hash })
        setSidebarOpen(false)
        return
      }
      if (plan.kind === 'fetch') {
        void ensurePageHtml(pathname)
          .then(() => {
            if (navSeq.current.isCurrent(seq)) {
              setHtmlVersion((value) => value + 1)
            }
          })
          .catch(() => {
            // Keep the route update even if content reload fails.
          })
          .finally(() => {
            if (!navSeq.current.isCurrent(seq)) return
            applyRoute({ pathname, hash })
            setSidebarOpen(false)
          })
        return
      }

      applyRoute({ pathname, hash })
      setSidebarOpen(false)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [applyRoute])

  useEffect(() => {
    if (typeof window === 'undefined') return

    const id = route.hash ? decodeHash(route.hash) : ''
    if (id) {
      const element = document.getElementById(id)
      if (element) {
        element.scrollIntoView()
        return
      }
    }
    window.scrollTo(0, 0)
  }, [route])

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return
      }

      const target = event.target
      if (!(target instanceof Element)) return
      const anchor = target.closest('a')
      if (!(anchor instanceof HTMLAnchorElement)) return
      if (anchor.target && anchor.target !== '_self') return
      if (anchor.hasAttribute('download')) return

      const href = anchor.getAttribute('href')
      if (!href || href.startsWith('#')) return

      const url = new URL(anchor.href, window.location.href)
      if (url.origin !== window.location.origin) return
      if (!pageMap[normalizePath(url.pathname)]) return

      event.preventDefault()
      navigate(`${url.pathname}${url.search}${url.hash}`)
    }

    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [navigate])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target
      const editable =
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        if (searchOpen) setSearchOpen(false)
        else openSearch()
        return
      }

      if (!editable && event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault()
        openSearch()
      }

      if (searchOpen && paletteError && event.key === 'Escape') {
        event.preventDefault()
        setSearchOpen(false)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [searchOpen, paletteError, openSearch])

  useEffect(() => {
    if (!searchOpen && !sidebarOpen) return

    // Lock the viewport scrollport only. Also locking body can create a
    // second scroll container and fight scrollbar-gutter: stable on html.
    // Sidebar drawer uses the same lock so body overscroll does not steal
    // touch scrolling from the inner nav.
    const { documentElement } = document
    const previousOverflow = documentElement.style.overflow
    documentElement.style.overflow = 'hidden'

    return () => {
      documentElement.style.overflow = previousOverflow
    }
  }, [searchOpen, sidebarOpen])

  useEffect(() => {
    const stored = getStorage('docs-color-scheme')

    const next =
      stored === 'dark' || stored === 'light'
        ? stored
        : window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light'

    // The server always renders the light theme, so the client applies the
    // stored preference after hydration.
    setScheme(next)
    document.documentElement.dataset.theme = next
    document.documentElement.dataset.colorScheme = next
  }, [])

  useEffect(() => {
    document.title = page
      ? route.pathname === '/'
        ? site.title
        : `${page.title} · ${site.title}`
      : `Page not found · ${site.title}`
  }, [page, route.pathname])

  // Initial pageview and SPA navigations; auto history tracking is disabled.
  useEffect(() => {
    trackUmamiPageview(route.pathname, document.title)
  }, [route.pathname])

  const toggleScheme = () => {

    setScheme((current) => {
      const next = current === 'dark' ? 'light' : 'dark'
      document.documentElement.dataset.theme = next
      document.documentElement.dataset.colorScheme = next
      setStorage('docs-color-scheme', next)
      return next
    })
  }

  const currentIndex = page ? flatPages.findIndex((entry) => entry.route === page.route) : -1
  const previousPage = currentIndex > 0 ? flatPages[currentIndex - 1] : undefined
  const nextPage =
    currentIndex >= 0 && currentIndex < flatPages.length - 1
      ? flatPages[currentIndex + 1]
      : undefined

  const appsRoute = isAppsRoute(route.pathname)
  const showToc = Boolean(page?.headings.length) && !appsRoute

  return (
    <div
      className={`docs-shell${appsRoute ? ' is-apps' : ''}`}
      data-color-scheme={scheme}
    >
      <Topbar
        siteTitle={site.title}
        scheme={scheme}
        onOpenSidebar={() => setSidebarOpen(true)}
        onOpenSearch={openSearch}
        onPrefetchSearch={prefetchSearchPalette}
        onToggleScheme={toggleScheme}
      />

      <div className={`docs-layout${showToc ? ' has-toc' : ''}${appsRoute ? ' is-apps' : ''}`}>
        <Sidebar
          nav={nav}
          currentRoute={route.pathname}
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />

        <main className="docs-main" id="main-content">
          {page ? (
            <Article
              key={`${page.route}:${htmlVersion}`}
              page={page}
              previous={previousPage}
              next={nextPage}
              appsLayout={appsRoute}
            />
          ) : (
            <NotFound />
          )}
        </main>

        {showToc && page && <Toc headings={page.headings} />}
      </div>

      <SiteFooter />

      {searchOpen && paletteError ? (
        <div className={`search-overlay${showToc ? ' has-toc' : ''}`}>
          <div
            ref={palettePanelRef}
            className="search-palette"
            role="dialog"
            aria-modal="true"
            aria-label="Search documentation"
          >
            <div className="search-palette-body">
              <p className="search-message" role="alert">
                Search couldn't be loaded. Check your connection and try again.
              </p>
              <button
                type="button"
                autoFocus
                onClick={() => setSearchOpen(false)}
              >
                Close
              </button>
              <button type="button" onClick={() => window.location.reload()}>
                Reload
              </button>
            </div>
          </div>
        </div>
      ) : searchOpen ? (
        <PaletteErrorBoundary
          onError={() => {
            setPaletteError(true)
            setSearchPalette(() => createLazySearchPalette())
          }}
        >
          <Suspense
            fallback={
              <SearchLoading
                showToc={showToc}
                onClose={() => setSearchOpen(false)}
              />
            }
          >
            <SearchPalette
              open={searchOpen}
              nav={nav}
              hasToc={showToc}
              onClose={() => setSearchOpen(false)}
              navigate={navigate}
            />
          </Suspense>
        </PaletteErrorBoundary>
      ) : null}
    </div>
  )
}

interface ArticleProps {
  page: DocsPage
  previous?: NavPage
  next?: NavPage
  /** Shared `/apps/*` shell: full-bleed width, app islands own chrome. */
  appsLayout?: boolean
}

function Article({ page, previous, next, appsLayout = false }: ArticleProps) {
  const contentRef = useRef<HTMLDivElement>(null)
  const [html, setHtml] = useState(() => resolvePageHtml(page))

  useEffect(() => {
    const resolved = resolvePageHtml(page)
    if (resolved) {
      setHtml(resolved)
      return
    }

    let cancelled = false
    void ensurePageHtml(page.route)
      .then((loaded) => {
        if (!cancelled) setHtml(loaded)
      })
      .catch(() => {
        if (!cancelled) setHtml('')
      })

    return () => {
      cancelled = true
    }
  }, [page])

  useEffect(() => {
    const container = contentRef.current
    if (!container || !html) return

    let cancelled = false
    const roots: Root[] = []
    const disposeMermaid = enhanceMermaidDiagrams(container)

    const items = Array.from(container.querySelectorAll<HTMLElement>('[data-demo]'))
      .map((element) => ({ element, name: element.dataset.demo }))
      .filter(
        (item): item is { element: HTMLElement; name: string } =>
          Boolean(item.name && isDemoName(item.name)),
      )
    void mountIslands(items, {
      load: (name) => demoLoaders[name as keyof typeof demoLoaders](),
      shouldCancel: () => cancelled,
      mount: ({ element }, Component) => {
        const root = createRoot(element)
        roots.push(root)
        root.render(createElement(Component as ComponentType))
      },
      onError: (name, error) => {
        console.error(`[docs] Failed to mount demo "${name}"`, error)
      },
    })

    return () => {
      cancelled = true
      disposeMermaid()
      for (const root of roots) {
        queueMicrotask(() => root.unmount())
      }
    }
  }, [html])

  return (
    <article className={appsLayout ? 'doc doc--app' : 'doc'}>
      {!appsLayout && page.breadcrumb.length > 0 && (
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <ol>
            {page.breadcrumb.map((item, index) => {
              const last = index === page.breadcrumb.length - 1
              return (
                <li key={`${item.title}-${index}`}>
                  {index === 0 && item.route === '/' && !last ? (
                    <a
                      href={item.route}
                      className="breadcrumb-home"
                      aria-label={item.title}
                      title={item.title}
                    >
                      <HomeIcon width={14} height={14} />
                    </a>
                  ) : item.route && !last ? (
                    <a href={item.route}>{item.title}</a>
                  ) : (
                    <span aria-current={last ? 'page' : undefined}>{item.title}</span>
                  )}
                </li>
              )
            })}
          </ol>
        </nav>
      )}

      {!appsLayout && (
        <header className="doc-header">
          <h1>{page.title}</h1>
        </header>
      )}

      <div
        ref={contentRef}
        className="doc-content"
        dangerouslySetInnerHTML={{ __html: html }}
      />
      {!appsLayout && <ContentLightbox containerRef={contentRef} html={html} />}

      {!appsLayout && (previous || next) && (
        <nav className="pager" aria-label="Previous and next pages">
          {previous ? (
            <a className="pager-link pager-previous" href={previous.route}>
              <span className="pager-label">
                <ArrowIcon className="pager-arrow pager-arrow-back" />
                Previous
              </span>
              <span className="pager-title">{previous.title}</span>
            </a>
          ) : (
            <span />
          )}
          {next && (
            <a className="pager-link pager-next" href={next.route}>
              <span className="pager-label">
                Next
                <ArrowIcon className="pager-arrow" />
              </span>
              <span className="pager-title">{next.title}</span>
            </a>
          )}
        </nav>
      )}
    </article>
  )
}

function NotFound() {
  return (
    <div className="not-found">
      <p className="not-found-code">404</p>
      <h1>Page not found</h1>
      <p>The page you are looking for does not exist or has moved.</p>
      <a className="not-found-link" href="/">
        Back to {site.title}
      </a>
    </div>
  )
}

function initialRoute(initialPath?: string): RouteState {
  if (typeof window === 'undefined') {
    return { pathname: normalizePath(initialPath ?? '/'), hash: '' }
  }
  return {
    pathname: normalizePath(window.location.pathname),
    hash: window.location.hash,
  }
}

/** Apps live under `/apps` and use a full-bleed content shell. */
function isAppsRoute(pathname: string): boolean {
  return pathname === '/apps' || pathname.startsWith('/apps/')
}

function decodeHash(hash: string): string {
  try {
    return decodeURIComponent(hash.slice(1))
  } catch {
    return hash.slice(1)
  }
}
