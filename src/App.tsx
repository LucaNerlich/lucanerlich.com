import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { nav, pageMap, site } from 'virtual:docs'
import Sidebar from './components/Sidebar'
import SiteFooter from './components/SiteFooter'
import Toc from './components/Toc'
import { ArrowIcon, BookIcon, MenuIcon, MoonIcon, SearchIcon, SunIcon } from './components/Icons'
import { demoLoaders, isDemoName } from './demos/registry'
import type { DocsPage, NavPage } from './lib/content'
import { flattenNav } from './lib/nav'
import { ensurePageHtml, resolvePageHtml } from './lib/page-html'
import { trackUmamiPageview } from './umami.ts'

const SearchPalette = lazy(() => import('./components/SearchPalette'))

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
  const [searchOpen, setSearchOpen] = useState(false)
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
    const finish = () => {
      window.history.pushState(null, '', `${pathname}${url.search}${url.hash}`)
      setRoute({ pathname, hash: url.hash })
      setSearchOpen(false)
      setSidebarOpen(false)
    }

    if (pageMap[pathname]) {
      void ensurePageHtml(pathname)
        .then(() => {
          setHtmlVersion((value) => value + 1)
          finish()
        })
        .catch(() => {
          window.location.assign(`${pathname}${url.search}${url.hash}`)
        })
      return
    }

    finish()
  }, [])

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
      if (pageMap[pathname]) {
        void ensurePageHtml(pathname)
          .then(() => setHtmlVersion((value) => value + 1))
          .catch(() => {
            // Keep the route update even if content reload fails.
          })
          .finally(() => {
            setRoute({ pathname, hash: window.location.hash })
            setSidebarOpen(false)
          })
        return
      }

      setRoute({
        pathname,
        hash: window.location.hash,
      })
      setSidebarOpen(false)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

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
        setSearchOpen((open) => !open)
        return
      }

      if (!editable && event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault()
        setSearchOpen(true)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    if (!searchOpen) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [searchOpen])

  useEffect(() => {
    let stored: string | null = null
    try {
      stored = localStorage.getItem('docs-color-scheme')
    } catch {
      // Ignore unavailable storage.
    }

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

  // SPA pageviews after the initial script load (Umami auto-tracks the first hit).
  const umamiReady = useRef(false)
  useEffect(() => {
    if (!umamiReady.current) {
      umamiReady.current = true
      return
    }
    trackUmamiPageview(route.pathname, document.title)
  }, [route.pathname])

  const toggleScheme = () => {
    setScheme((current) => {
      const next = current === 'dark' ? 'light' : 'dark'
      document.documentElement.dataset.theme = next
      document.documentElement.dataset.colorScheme = next
      try {
        localStorage.setItem('docs-color-scheme', next)
      } catch {
        // Ignore unavailable storage.
      }
      return next
    })
  }

  const currentIndex = page ? flatPages.findIndex((entry) => entry.route === page.route) : -1
  const previousPage = currentIndex > 0 ? flatPages[currentIndex - 1] : undefined
  const nextPage =
    currentIndex >= 0 && currentIndex < flatPages.length - 1
      ? flatPages[currentIndex + 1]
      : undefined

  return (
    <div className="docs-shell" data-color-scheme={scheme}>
      <header className="topbar">
        <div className="topbar-left">
          <div className="mobile-menu">
            <button
              type="button"
              className="icon-button"
              aria-label="Open navigation"
              onClick={() => setSidebarOpen(true)}
            >
              <MenuIcon />
            </button>
          </div>
          <a className="brand" href="/">
            <span className="brand-mark">
              <BookIcon width={20} height={20} />
            </span>
            <span className="brand-title">{site.title}</span>
          </a>
        </div>

        <button
          type="button"
          className="search-trigger"
          onClick={() => setSearchOpen(true)}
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
            onClick={toggleScheme}
          >
            {scheme === 'dark' ? <SunIcon /> : <MoonIcon />}
          </button>
        </div>
      </header>

      <div className={`docs-layout${page?.headings.length ? ' has-toc' : ''}`}>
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
            />
          ) : (
            <NotFound />
          )}
        </main>

        {page && page.headings.length > 0 && <Toc headings={page.headings} />}
      </div>

      <SiteFooter />

      {searchOpen && (
        <Suspense fallback={null}>
          <SearchPalette
            open={searchOpen}
            nav={nav}
            onClose={() => setSearchOpen(false)}
            navigate={navigate}
          />
        </Suspense>
      )}
    </div>
  )
}

interface ArticleProps {
  page: DocsPage
  previous?: NavPage
  next?: NavPage
}

function Article({ page, previous, next }: ArticleProps) {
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

    const mountIslands = async () => {
      const nodes = container.querySelectorAll<HTMLElement>('[data-demo]')
      for (const element of nodes) {
        const name = element.dataset.demo
        if (!name || !isDemoName(name)) continue

        const Component = await demoLoaders[name]()
        if (cancelled) return

        const root = createRoot(element)
        roots.push(root)
        root.render(<Component />)
      }
    }

    void mountIslands()

    return () => {
      cancelled = true
      for (const root of roots) {
        queueMicrotask(() => root.unmount())
      }
    }
  }, [html])

  return (
    <article className="doc">
      {page.breadcrumb.length > 0 && (
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <ol>
            {page.breadcrumb.map((item, index) => {
              const last = index === page.breadcrumb.length - 1
              return (
                <li key={`${item.title}-${index}`}>
                  {item.route && !last ? (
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

      <header className="doc-header">
        <h1>{page.title}</h1>
      </header>

      <div
        ref={contentRef}
        className="doc-content"
        dangerouslySetInnerHTML={{ __html: html }}
      />

      {(previous || next) && (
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

function normalizePath(pathname: string): string {
  if (!pathname || pathname === '/') return '/'
  return pathname.endsWith('/') ? pathname : `${pathname}/`
}

function decodeHash(hash: string): string {
  try {
    return decodeURIComponent(hash.slice(1))
  } catch {
    return hash.slice(1)
  }
}
