import type { Heading, PhrasingContent, Root } from 'mdast'
import { visit } from 'unist-util-visit'

/**
 * Pandoc / Obsidian trailing heading id: `## Title {#custom-id}`.
 * Only the `{#id}` form (not classes or key=value attrs).
 */
const HEADING_ID_ATTR_RE = /\s*\{#([A-Za-z][\w:.-]*)\}\s*$/

type HeadingData = {
  hProperties?: { id?: string; [key: string]: unknown }
  [key: string]: unknown
}

/** Read an id previously applied by `applyHeadingIds` / `remarkHeadingIds`. */
export function readHeadingId(node: Heading): string | undefined {
  const data = node.data as HeadingData | undefined
  const id = data?.hProperties?.id
  return typeof id === 'string' && id ? id : undefined
}

const issuedBySlugger = new WeakMap<object, Set<string>>()

function issuedIds(slugger: object): Set<string> {
  let issued = issuedBySlugger.get(slugger)
  if (!issued) {
    issued = new Set()
    issuedBySlugger.set(slugger, issued)
  }
  return issued
}

/**
 * Heading id as rehype-slug assigns it: explicit `{#id}` wins and is reserved
 * in the slugger so a later auto heading gets a distinct id. A colliding
 * explicit id gets a numeric suffix instead of duplicating an earlier id.
 */
export function headingDomId(
  node: Heading,
  text: string,
  slugger: { slug: (value: string) => string },
): string {
  const issued = issuedIds(slugger)
  const explicit = readHeadingId(node)
  if (explicit) {
    let id = explicit
    if (issued.has(id)) {
      let suffix = 1
      while (issued.has(`${explicit}-${suffix}`)) suffix += 1
      id = `${explicit}-${suffix}`
    }
    slugger.slug(explicit)
    issued.add(id)
    return id
  }
  const id = slugger.slug(text)
  issued.add(id)
  return id
}

/** Store a computed heading id so remark-rehype/rehype-slug keep it verbatim. */
export function setHeadingId(node: Heading, id: string): void {
  const data = (node.data ?? {}) as HeadingData
  node.data = { ...data, hProperties: { ...data.hProperties, id } }
}

/**
 * Strip trailing `{#id}` from heading text and set `data.hProperties.id` so
 * remark-rehype + rehype-slug keep that id (rehype-slug leaves existing ids).
 */
export function applyHeadingIds(tree: Root): void {
  visit(tree, 'heading', (node: Heading) => {
    const id = takeTrailingHeadingId(node)
    if (!id) return
    setHeadingId(node, id)
  })
}

/** Remark plugin: apply before TOC extract and rehype-slug. */
export function remarkHeadingIds() {
  return (tree: Root) => {
    applyHeadingIds(tree)
  }
}

function takeTrailingHeadingId(node: Heading): string | undefined {
  const children = node.children
  if (children.length === 0) return undefined

  // Prefer the last text leaf so emphasis/code before `{#id}` still works.
  for (let i = children.length - 1; i >= 0; i -= 1) {
    const child = children[i]
    if (child.type !== 'text') {
      // Only skip empty soft breaks; any other phrasing after the id blocks a match.
      if (child.type === 'break') continue
      return undefined
    }

    const match = child.value.match(HEADING_ID_ATTR_RE)
    if (!match || match.index === undefined) return undefined

    const id = match[1]
    child.value = child.value.slice(0, match.index).replace(/\s+$/, '')
    if (!child.value) children.splice(i, 1)
    trimTrailingPhrasingSpace(children)
    return id
  }

  return undefined
}

function trimTrailingPhrasingSpace(children: PhrasingContent[]): void {
  for (let i = children.length - 1; i >= 0; i -= 1) {
    const child = children[i]
    if (child.type !== 'text') return
    child.value = child.value.replace(/\s+$/, '')
    if (child.value) return
    children.splice(i, 1)
  }
}
