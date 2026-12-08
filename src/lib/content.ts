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
  /** Present in SSR and Vite serve; omitted from prod client builds and loaded on demand. */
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
  /** Optional sidebar title color, from the config.yaml of a folder shown as this link. */
  color?: string
}

export interface NavFolder {
  type: 'folder'
  id: string
  title: string
  /** Route of the folder index page, when the folder has one. */
  route?: string
  /** When true, folder starts expanded in the sidebar (default is collapsed). */
  expanded?: boolean
  /** Optional sidebar title color from the folder config.yaml. */
  color?: string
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
  /** Omitted from JSON when empty or identical to `title`. */
  section?: string
  text: string
  /** Omitted from JSON when empty. */
  breadcrumb?: string
}

export interface SearchIndex {
  version: 1
  items: SearchItem[]
}
