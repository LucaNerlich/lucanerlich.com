declare module 'virtual:docs' {
  import type { DocsPage, NavNode, SiteConfig } from './lib/content'

  export const site: SiteConfig
  export const nav: NavNode[]
  export const pageMap: Record<string, DocsPage>
}
