export interface TocHeading {
  id: string
  text: string
  depth: 2 | 3
}

export interface Breadcrumb {
  title: string
  route?: string
}

export interface DocsPage {
  route: string
  title: string
  description: string
  /** Present in the SSR bundle; omitted from the client bundle and loaded on demand. */
  html?: string
  headings: TocHeading[]
  breadcrumb: Breadcrumb[]
  source: string
  hidden: boolean
}

export interface NavPage {
  type: 'page'
  id: string
  title: string
  route: string
}

export interface NavFolder {
  type: 'folder'
  id: string
  title: string
  children: NavNode[]
}

export type NavNode = NavPage | NavFolder

export interface SiteConfig {
  title: string
  description: string
}

export interface DocsData {
  site: SiteConfig
  nav: NavNode[]
  pageMap: Record<string, DocsPage>
}

export interface SearchItem {
  id: string
  route: string
  title: string
  section: string
  text: string
  breadcrumb: string
}

export interface SearchIndex {
  version: 1
  items: SearchItem[]
}
