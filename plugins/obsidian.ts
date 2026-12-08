import path from 'node:path'
import { slug } from 'github-slugger'
import { SKIP, visit } from 'unist-util-visit'
import type {
  Blockquote,
  BlockContent,
  DefinitionContent,
  Image,
  Link,
  Paragraph,
  PhrasingContent,
  Root,
  Text,
} from 'mdast'
import {
  isImageFile,
  isInDraftFolder,
  resolveDocsImage,
  safeDecode,
  type DocImagesContext,
} from './doc-images.ts'

/**
 * Obsidian-flavoured Markdown supported by the docs build:
 * image embeds `![[image.png]]`, wiki links `[[Page#Heading|label]]`, and
 * callouts `> [!note] Title`. Other Obsidian syntax is left as plain text.
 */

/** `![[...]]` (embed) or `[[...]]` (wiki link). */
const WIKI_RE = /(!?)\[\[([^[\]\n]+?)\]\]/g

/** Non-note files Obsidian links to; note names like "AEM 6.5" or "Node.js" are not files. */
const ATTACHMENT_EXTENSIONS = new Set([
  '.pdf', '.canvas', '.csv', '.json', '.txt', '.zip',
  '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.key', '.numbers', '.pages',
  '.mp3', '.wav', '.m4a', '.ogg', '.flac', '.3gp', '.mp4', '.webm', '.ogv', '.mov', '.mkv',
])

function isAttachmentFile(linkpath: string): boolean {
  return isImageFile(linkpath) || ATTACHMENT_EXTENSIONS.has(path.posix.extname(linkpath).toLowerCase())
}

export interface HeadingAnchor {
  text: string
  /** Rendered heading id; `''` for the leading H1, which becomes the page title. */
  id: string
}

export interface ObsidianPage {
  /** Docs-relative source path, e.g. `guides/setup/index.md`. */
  rel: string
  /** Undefined for draft pages. */
  route?: string
  isIndex: boolean
  anchors: readonly HeadingAnchor[]
}

export interface ObsidianPageIndex {
  paths: Map<string, ObsidianPage>
  folded: Map<string, ObsidianPage[]>
  byName: Map<string, ObsidianPage[]>
  byFolderName: Map<string, ObsidianPage[]>
  /** Note path keys (and folder keys for index notes) for suffix matches. */
  keys: Array<[string, ObsidianPage]>
  draftFolders: ReadonlySet<string>
}

export interface ObsidianContext extends DocImagesContext {
  pages: ObsidianPageIndex
}

export function createPageIndex(
  pages: readonly ObsidianPage[],
  draftFolders: ReadonlySet<string>,
): ObsidianPageIndex {
  const index: ObsidianPageIndex = {
    paths: new Map(),
    folded: new Map(),
    byName: new Map(),
    byFolderName: new Map(),
    keys: [],
    draftFolders,
  }

  // Folder keys first so an explicit `foo.md` wins over `foo/index.md` for `[[foo]]`.
  for (const page of pages) {
    if (!page.isIndex) continue
    const folderKey = path.posix.dirname(noteKey(page.rel))
    const key = folderKey === '.' ? '' : folderKey
    addPath(index, key, page)
    if (key) push(index.byFolderName, path.posix.basename(key).toLowerCase(), page)
  }
  for (const page of pages) {
    const key = noteKey(page.rel)
    addPath(index, key, page)
    push(index.byName, path.posix.basename(key).toLowerCase(), page)
  }
  return index
}

export type WikiResolution =
  | { ok: true; page: ObsidianPage }
  | { ok: false; kind: 'draft' | 'missing' }
  | { ok: false; kind: 'ambiguous'; matches: ObsidianPage[] }

/**
 * Resolves a wiki link path like Obsidian: relative to the note, then from the
 * docs root, then a unique note name (or folder name for `index.md` notes)
 * anywhere under docs/. Paths with folders also match as a unique path suffix.
 */
export function resolveWikiPage(
  linkpath: string,
  sourceRel: string,
  index: ObsidianPageIndex,
): WikiResolution {
  const noteDir = path.posix.dirname(sourceRel) === '.' ? '' : path.posix.dirname(sourceRel)
  const variants = unique(
    [linkpath, safeDecode(linkpath)].map((value) =>
      value.normalize('NFC').trim().replace(/\.md$/i, '').replace(/\/+$/, ''),
    ),
  ).filter(Boolean)

  let draft = false

  for (const variant of variants) {
    for (const candidate of [path.posix.join(noteDir, variant), variant.replace(/^\/+/, '')]) {
      let key = path.posix.normalize(candidate)
      if (key === '.') key = ''
      if (key === '..' || key.startsWith('../')) continue

      const page = lookupPath(index, key)
      if (page?.route) return { ok: true, page }
      // A draft at the Obsidian-resolved path must not fall through to a same-named page elsewhere.
      if (page || isInDraftFolder(key, index.draftFolders)) return { ok: false, kind: 'draft' }
    }
  }

  for (const variant of variants) {
    const lower = variant.toLowerCase()
    const matches = variant.includes('/')
      ? uniquePages(
          index.keys
            .filter(([key]) => key.toLowerCase().endsWith(`/${lower.replace(/^\/+/, '')}`))
            .map(([, page]) => page),
        )
      : (index.byName.get(lower) ?? index.byFolderName.get(lower) ?? [])
    if (matches.length === 0) continue

    const published = matches.filter((page) => page.route)
    if (published.length === 1) return { ok: true, page: published[0] }
    if (published.length > 1) return { ok: false, kind: 'ambiguous', matches: published }
    draft = true
  }

  return { ok: false, kind: draft ? 'draft' : 'missing' }
}

/** Heading id on `page` for an Obsidian heading reference, matched like rehype-slug ids. */
export function findHeadingId(page: ObsidianPage, heading: string): string | undefined {
  const wanted = comparableSlug(heading)
  return page.anchors.find((anchor) => comparableSlug(anchor.text) === wanted)?.id
}

/** Plain text for Obsidian syntax in titles, descriptions, and heading ids. */
export function obsidianPlainText(text: string): string {
  return text.replace(WIKI_RE, (match, bang: string, inner: string) => {
    if (bang) return parseImageEmbed(inner) ? ' ' : match
    return parseWikiLink(inner).display
  })
}

/**
 * Replaces Obsidian image embeds and wiki links in text nodes. Unresolved image
 * embeds stay as written; unresolved wiki links become plain text. Both warn.
 */
export function remarkObsidian(context: ObsidianContext) {
  return async (tree: Root) => {
    remarkCallouts(tree)

    const pendingImages: Array<{ node: Image; rel: string }> = []

    visit(tree, 'text', (node: Text, index, parent) => {
      if (index === undefined || parent === undefined || !node.value.includes('[[')) return

      const value = node.value
      const replacement: PhrasingContent[] = []
      let changed = false
      let last = 0

      for (const match of value.matchAll(WIKI_RE)) {
        const [raw, bang, inner] = match
        let next: PhrasingContent | null

        if (bang) {
          const image = embedImage(inner, raw, context)
          if (image) pendingImages.push(image)
          next = image?.node ?? null
        } else if (parent.type === 'link') {
          next = null
        } else {
          next = wikiLink(inner, raw, context)
        }
        if (!next) continue

        if (match.index > last) {
          replacement.push({ type: 'text', value: value.slice(last, match.index) })
        }
        replacement.push(next)
        last = match.index + raw.length
        changed = true
      }

      if (!changed) return
      if (last < value.length) replacement.push({ type: 'text', value: value.slice(last) })
      ;(parent.children as PhrasingContent[]).splice(index, 1, ...replacement)
      return [SKIP, index + replacement.length]
    })

    await Promise.all(
      pendingImages.map(async ({ node, rel }) => {
        node.url = await context.assets.url(rel)
      }),
    )
  }
}

interface ImageEmbed {
  target: string
  alt: string
  width?: number
  height?: number
}

/** Parses the inside of `![[...]]`; null for non-image embeds (notes, PDFs, …). */
export function parseImageEmbed(inner: string): ImageEmbed | null {
  const [rawTarget, ...options] = inner.split('|')
  const target = rawTarget.split('#')[0].trim()
  if (!target || !isImageFile(target)) return null

  const embed: ImageEmbed = { target, alt: '' }
  for (const option of options) {
    const value = option.trim()
    const size = /^(\d+)(?:x(\d+))?$/.exec(value)
    if (size) {
      embed.width = Number(size[1])
      if (size[2]) embed.height = Number(size[2])
    } else if (value && !embed.alt) {
      embed.alt = value
    }
  }

  if (!embed.alt) {
    const name = path.posix.basename(safeDecode(target))
    embed.alt = name.slice(0, name.length - path.posix.extname(name).length)
  }
  return embed
}

function embedImage(
  inner: string,
  raw: string,
  context: ObsidianContext,
): { node: Image; rel: string } | null {
  const embed = parseImageEmbed(inner)
  if (!embed) return null

  const resolved = resolveDocsImage(embed.target, context.sourceRel, context.images)
  if (!resolved.ok) {
    context.logger.warn(`[docs] ${context.sourceRel}: image embed ${resolved.reason} (${raw})`)
    return null
  }

  const hProperties: Record<string, number> = {}
  if (embed.width !== undefined) hProperties.width = embed.width
  if (embed.height !== undefined) hProperties.height = embed.height
  // url is filled in once the content-hashed asset URL is known.
  const node: Image = { type: 'image', url: '', alt: embed.alt, data: { hProperties } }
  return { node, rel: resolved.rel }
}

interface WikiLinkParts {
  linkpath: string
  heading: string
  display: string
}

function parseWikiLink(inner: string): WikiLinkParts {
  const pipe = inner.indexOf('|')
  const target = (pipe === -1 ? inner : inner.slice(0, pipe)).trim()
  const label = pipe === -1 ? '' : inner.slice(pipe + 1).trim()

  const hashIndex = target.indexOf('#')
  const linkpath = (hashIndex === -1 ? target : target.slice(0, hashIndex)).trim()
  const subpaths =
    hashIndex === -1
      ? []
      : target
          .slice(hashIndex + 1)
          .split('#')
          .map((part) => part.trim())
          .filter(Boolean)
  const heading = subpaths.at(-1) ?? ''

  const display =
    label || (heading ? (linkpath ? `${linkpath} > ${heading}` : heading) : linkpath)
  return { linkpath, heading, display }
}

function wikiLink(inner: string, raw: string, context: ObsidianContext): PhrasingContent | null {
  const { linkpath, heading, display } = parseWikiLink(inner)
  const warn = (message: string) => context.logger.warn(`[docs] ${context.sourceRel}: ${message}`)

  let page: ObsidianPage | undefined
  let route = ''
  if (linkpath) {
    const resolved = resolveWikiPage(linkpath, context.sourceRel, context.pages)
    if (!resolved.ok) {
      // `[[file.pdf]]`-style links to attachments are left as written.
      if (resolved.kind === 'missing' && isAttachmentFile(linkpath)) return null
      if (resolved.kind === 'draft') warn(`link points to a draft page (${raw})`)
      else if (resolved.kind === 'ambiguous') {
        warn(
          `ambiguous wiki link (${raw}) matches ${resolved.matches.map((match) => match.rel).join(', ')}; use a path`,
        )
      } else warn(`broken internal link (${raw})`)
      return { type: 'text', value: display }
    }
    page = resolved.page
    route = resolved.page.route ?? ''
  } else {
    page = lookupPath(context.pages, noteKey(context.sourceRel))
    if (!heading || !page) return { type: 'text', value: display }
  }

  let hash = ''
  if (heading && !heading.startsWith('^')) {
    const id = findHeadingId(page, heading)
    if (id === undefined) {
      warn(`wiki link heading not found (${raw})`)
      hash = `#${slug(heading)}`
    } else if (id) {
      hash = `#${id}`
    }
  }

  const link: Link = {
    type: 'link',
    url: `${route}${hash}` || '#',
    children: [{ type: 'text', value: display }],
  }
  return link
}

const CALLOUT_TYPES: ReadonlyMap<string, string> = new Map([
  ['note', 'note'],
  ['abstract', 'abstract'],
  ['summary', 'abstract'],
  ['tldr', 'abstract'],
  ['info', 'info'],
  ['todo', 'todo'],
  ['tip', 'tip'],
  ['hint', 'tip'],
  ['important', 'tip'],
  ['success', 'success'],
  ['check', 'success'],
  ['done', 'success'],
  ['question', 'question'],
  ['help', 'question'],
  ['faq', 'question'],
  ['warning', 'warning'],
  ['caution', 'warning'],
  ['attention', 'warning'],
  ['failure', 'failure'],
  ['fail', 'failure'],
  ['missing', 'failure'],
  ['danger', 'danger'],
  ['error', 'danger'],
  ['bug', 'bug'],
  ['example', 'example'],
  ['quote', 'quote'],
  ['cite', 'quote'],
])

const CALLOUT_RE = /^\[!([A-Za-z][\w-]*)\]([+-]?)[ \t]*/

/**
 * `> [!type][+-] Title` blockquotes → `<div class="callout">` (or `<details>` when
 * foldable). Unknown types use note styling. Content stays in mdast, so search
 * text and headings keep working.
 */
function remarkCallouts(tree: Root) {
  visit(tree, 'blockquote', (node: Blockquote) => {
    const first = node.children[0]
    if (first?.type !== 'paragraph') return
    const head = first.children[0]
    if (head?.type !== 'text') return
    const match = CALLOUT_RE.exec(head.value)
    if (!match) return

    const typed = match[1].toLowerCase()
    const type = CALLOUT_TYPES.get(typed) ?? 'note'
    const fold = match[2]

    const title: PhrasingContent[] = []
    const body: PhrasingContent[] = []
    let inBody = false
    const rest: PhrasingContent[] = [
      { type: 'text', value: head.value.slice(match[0].length) },
      ...first.children.slice(1),
    ]
    for (const child of rest) {
      if (inBody) {
        body.push(child)
      } else if (child.type === 'break') {
        inBody = true
      } else if (child.type === 'text' && child.value.includes('\n')) {
        const lineEnd = child.value.indexOf('\n')
        title.push({ type: 'text', value: child.value.slice(0, lineEnd) })
        body.push({ type: 'text', value: child.value.slice(lineEnd + 1) })
        inBody = true
      } else {
        title.push(child)
      }
    }

    const titleChildren = trimPhrasing(title)
    const bodyChildren = trimPhrasing(body)
    const titleNode: Paragraph = {
      type: 'paragraph',
      children:
        titleChildren.length > 0
          ? titleChildren
          : [{ type: 'text', value: typed[0].toUpperCase() + typed.slice(1) }],
      data: { hName: fold ? 'summary' : 'div', hProperties: { className: ['callout-title'] } },
    }

    const content: Array<BlockContent | DefinitionContent> = [
      ...(bodyChildren.length > 0 ? [{ type: 'paragraph', children: bodyChildren } as Paragraph] : []),
      ...node.children.slice(1),
    ]

    node.data = {
      ...node.data,
      hName: fold ? 'details' : 'div',
      hProperties: {
        className: ['callout'],
        dataCallout: type,
        ...(fold === '+' ? { open: true } : {}),
      },
    }
    // A custom node type keeps nested blockquotes distinguishable from the
    // wrapper; mdast-util-to-hast renders unknown parents as `div`.
    const wrapper = {
      type: 'calloutContent',
      children: content,
      data: { hName: 'div', hProperties: { className: ['callout-content'] } },
    }
    node.children = [titleNode, ...(content.length > 0 ? [wrapper as unknown as BlockContent] : [])]
  })
}

function trimPhrasing(nodes: PhrasingContent[]): PhrasingContent[] {
  const result = [...nodes]
  const first = result[0]
  if (first?.type === 'text') result[0] = { ...first, value: first.value.trimStart() }
  const lastIndex = result.length - 1
  const last = result[lastIndex]
  if (last?.type === 'text') result[lastIndex] = { ...last, value: last.value.trimEnd() }
  return result.filter((node) => node.type !== 'text' || node.value !== '')
}

function noteKey(rel: string): string {
  return rel.normalize('NFC').replace(/\.md$/i, '')
}

function addPath(index: ObsidianPageIndex, key: string, page: ObsidianPage) {
  index.paths.set(key, page)
  index.keys.push([key, page])
  push(index.folded, key.toLowerCase(), page)
}

function lookupPath(index: ObsidianPageIndex, key: string): ObsidianPage | undefined {
  const exact = index.paths.get(key)
  if (exact) return exact
  const folded = uniquePages(index.folded.get(key.toLowerCase()) ?? [])
  return folded.length === 1 ? folded[0] : undefined
}

function comparableSlug(value: string): string {
  return slug(value).replace(/-+/g, '-').replace(/^-|-$/g, '')
}

function uniquePages(pages: ObsidianPage[]): ObsidianPage[] {
  return [...new Set(pages)]
}

function unique(values: string[]): string[] {
  return [...new Set(values)]
}

function push<T>(map: Map<string, T[]>, key: string, value: T) {
  const list = map.get(key)
  if (list) list.push(value)
  else map.set(key, [value])
}
