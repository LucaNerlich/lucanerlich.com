import GithubSlugger from 'github-slugger'
import { toString as mdastToString } from 'mdast-util-to-string'
import remarkParse from 'remark-parse'
import { unified } from 'unified'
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
  const flat = cleanText(text)
  if (!flat) return ''
  return flat.length <= max ? flat : flat.slice(0, max)
}

/** Push a capped section body into `chunks`. */
export function pushWindowedChunks(
  chunks: SearchChunk[],
  section: string,
  slug: string | undefined,
  rawText: string,
): void {
  const text = windowSearchText(rawText)
  if (!text && !section) return
  chunks.push({ section, slug, text })
}

/**
 * Plain text of a node for search. Raw HTML nodes (rendered Mermaid figures,
 * demo islands, inline tags) are skipped; text between inline tags is kept.
 */
function plainText(node: Nodes): string {
  return mdastToString(node, { includeHtml: false })
}

/** Like plainText, but separates block children (callout title/body, list items). */
export function blockText(node: Nodes): string {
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
 * Walk a Markdown AST and emit search chunks, flushing on headings at or
 * below SEARCH_CHUNK_HEADING_DEPTH (default h2 + h3).
 */
export function collectSearchChunks(
  tree: Root,
  options: {
    description: string
    headingIds?: WeakMap<Heading, string>
    maxDepth?: number
  },
): SearchChunk[] {
  const maxDepth = options.maxDepth ?? SEARCH_CHUNK_HEADING_DEPTH
  const headingIds = options.headingIds
  const chunks: SearchChunk[] = []

  let current: { section: string; slug?: string; parts: string[] } = {
    section: '',
    parts: [],
  }

  const flush = () => {
    pushWindowedChunks(chunks, current.section, current.slug, current.parts.join(' '))
  }

  for (const child of tree.children) {
    if (child.type === 'heading' && child.depth <= maxDepth) {
      flush()
      current = {
        section: cleanText(plainText(child)),
        slug: headingIds?.get(child),
        parts: [],
      }
    } else {
      const text = cleanText(blockText(child))
      if (text) current.parts.push(text)
    }
  }
  flush()

  if (chunks.length === 0) {
    chunks.push({ section: '', text: options.description })
  } else if (!chunks[0].text) {
    chunks[0].text = options.description
  }

  return chunks
}

/**
 * Shared heading-id extraction and chunking for rendered pages and the
 * lightweight test helper, mirroring the remark pipeline.
 */
export function extractSearchTree(
  tree: Root,
  options: {
    description: string
    maxDepth?: number
    stripLeadingH1?: boolean
  },
): { chunks: SearchChunk[]; headings: TocHeading[] } {
  if (options.stripLeadingH1) {
    const first = tree.children[0]
    if (first?.type === 'heading' && first.depth === 1) {
      tree.children.shift()
    }
  }
  applyHeadingIds(tree)
  const slugger = new GithubSlugger()
  const headingIds = new WeakMap<Heading, string>()
  const headings: TocHeading[] = []
  visit(tree, 'heading', (node: Heading) => {
    const text = cleanText(mdastToString(node))
    if (!text && !readHeadingId(node)) return
    const id = headingDomId(node, text, slugger)
    setHeadingId(node, id)
    headingIds.set(node, id)
    if (text && (node.depth === 2 || node.depth === 3)) {
      headings.push({ id, text, depth: node.depth })
    }
  })
  return {
    chunks: collectSearchChunks(tree, {
      description: options.description,
      headingIds,
      maxDepth: options.maxDepth,
    }),
    headings,
  }
}

/**
 * Lightweight Markdown → search chunks (no HTML render). Uses the same
 * extraction path as `remarkExtract`.
 */
export function extractSearchChunks(
  source: string,
  description = '',
  maxDepth = SEARCH_CHUNK_HEADING_DEPTH,
): SearchChunk[] {
  const tree = unified().use(remarkParse).parse(source) as Root
  return extractSearchTree(tree, {
    description,
    maxDepth,
    stripLeadingH1: true,
  }).chunks
}

/** Drop empty optional fields so search-index.json stays lean. */
export function compactSearchItem(item: SearchItem): SearchItem {
  const next: SearchItem = {
    id: item.id,
    route: item.route,
    title: item.title,
    text: item.text.slice(0, SEARCH_TEXT_MAX),
  }
  if (item.section) next.section = item.section
  if (item.breadcrumb) next.breadcrumb = item.breadcrumb
  return next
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
      const section =
        chunk.section && chunk.section !== page.title ? chunk.section : ''
      items.push(
        compactSearchItem({
          id: `${page.route}#${chunk.slug ?? 'overview'}-${index}`,
          route: chunk.slug ? `${page.route}#${chunk.slug}` : page.route,
          title: page.title,
          ...(section ? { section } : {}),
          text: chunk.text,
          ...(breadcrumb ? { breadcrumb } : {}),
        }),
      )
    })
  }
  return items
}

function cleanText(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}
