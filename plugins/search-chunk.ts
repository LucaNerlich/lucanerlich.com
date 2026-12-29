import GithubSlugger from 'github-slugger'
import { toString as mdastToString } from 'mdast-util-to-string'
import type { Heading, Nodes, Root } from 'mdast'
import { visit } from 'unist-util-visit'
import type { SearchItem, TocHeading } from '../src/lib/content.ts'
import {
  applyHeadingIds,
  headingDomId,
  readHeadingId,
  setHeadingId,
} from './heading-ids.ts'

/** Cap per-section search body; Fuse only needs a short window for snippets. */
export const SEARCH_TEXT_MAX = 600

/** Flush a new search chunk when heading depth is at or below this (h2 + h3). */
export const SEARCH_CHUNK_HEADING_DEPTH = 3

export interface SearchChunk {
  section: string
  slug?: string
  text: string
}

/**
 * Cap a section body at SEARCH_TEXT_MAX. h3 chunking is the primary coverage
 * fix (shorter natural windows); this hard ceiling keeps search-index.json
 * from ballooning again.
 */
export function windowSearchText(text: string, max = SEARCH_TEXT_MAX): string {
  return cleanText(text).slice(0, max)
}

/**
 * Plain text of a node for search. Raw HTML nodes (rendered Mermaid figures,
 * demo islands, inline tags) are skipped; text between inline tags is kept.
 */
function plainText(node: Nodes): string {
  return mdastToString(node, { includeHtml: false })
}

/** Like plainText, but separates block children (callout title/body, list items). */
function blockText(node: Nodes): string {
  if (
    'children' in node &&
    node.type !== 'paragraph' &&
    node.type !== 'heading' &&
    node.type !== 'tableCell'
  ) {
    return node.children.map((child) => blockText(child as Nodes)).join(' ')
  }
  return plainText(node)
}

/**
 * Strip the leading H1, assign heading ids, and emit search chunks that
 * flush on headings at or below SEARCH_CHUNK_HEADING_DEPTH.
 */
export function extractSearchTree(
  tree: Root,
  description: string,
): { chunks: SearchChunk[]; headings: TocHeading[] } {
  const first = tree.children[0]
  if (first?.type === 'heading' && first.depth === 1) tree.children.shift()
  applyHeadingIds(tree)

  const slugger = new GithubSlugger()
  const headings: TocHeading[] = []
  visit(tree, 'heading', (node: Heading) => {
    const text = cleanText(mdastToString(node))
    if (!text && !readHeadingId(node)) return
    const id = headingDomId(node, text, slugger)
    setHeadingId(node, id)
    if (text && (node.depth === 2 || node.depth === 3)) {
      headings.push({ id, text, depth: node.depth })
    }
  })

  const chunks: SearchChunk[] = []
  let current: { section: string; slug?: string; parts: string[] } = { section: '', parts: [] }
  const flush = () => {
    const text = windowSearchText(current.parts.join(' '))
    if (text || current.section) chunks.push({ section: current.section, slug: current.slug, text })
  }

  for (const child of tree.children) {
    if (child.type === 'heading' && child.depth <= SEARCH_CHUNK_HEADING_DEPTH) {
      flush()
      current = { section: cleanText(plainText(child)), slug: readHeadingId(child), parts: [] }
    } else {
      const text = cleanText(blockText(child))
      if (text) current.parts.push(text)
    }
  }
  flush()

  if (chunks.length === 0) {
    chunks.push({ section: '', text: description })
  } else if (!chunks[0].text) {
    chunks[0].text = description
  }
  return { chunks, headings }
}

export interface SearchPageInput {
  searchable: boolean
  route: string
  title: string
  breadcrumbTitles: string[]
  chunks: SearchChunk[]
}

/**
 * Assemble Fuse index items for rendered pages.
 * Draft pages are excluded before this step; `hidden` still searches unless
 * `searchable` is false (`search: false` frontmatter).
 */
export function buildSearchItems(pages: readonly SearchPageInput[]): SearchItem[] {
  const items: SearchItem[] = []
  for (const page of pages) {
    if (!page.searchable) continue
    const breadcrumb = page.breadcrumbTitles.join(' / ')
    page.chunks.forEach((chunk, index) => {
      const item: SearchItem = {
        id: `${page.route}#${chunk.slug ?? 'overview'}-${index}`,
        route: chunk.slug ? `${page.route}#${chunk.slug}` : page.route,
        title: page.title,
        text: chunk.text.slice(0, SEARCH_TEXT_MAX),
      }
      if (chunk.section && chunk.section !== page.title) item.section = chunk.section
      if (breadcrumb) item.breadcrumb = breadcrumb
      items.push(item)
    })
  }
  return items
}

function cleanText(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}
