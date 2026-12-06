import { visit } from 'unist-util-visit'
import type {
  BlockContent,
  Blockquote,
  DefinitionContent,
  Paragraph,
  PhrasingContent,
  Root,
} from 'mdast'

/**
 * GitHub Alerts / Obsidian callouts: `> [!type] Title` (optional `+`/`-` fold).
 * Ported from docs-renderer `plugins/obsidian.ts` (`remarkCallouts`).
 * Unknown types keep note styling via the default accent.
 */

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

export function remarkCallouts() {
  return (tree: Root) => {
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
        data: {
          hName: fold ? 'summary' : 'div',
          hProperties: { className: ['callout-title'] },
        },
      }

      const content: Array<BlockContent | DefinitionContent> = [
        ...(bodyChildren.length > 0
          ? [{ type: 'paragraph', children: bodyChildren } as Paragraph]
          : []),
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
      // Custom node type keeps nested blockquotes distinguishable from the
      // wrapper; mdast-util-to-hast renders unknown parents as `div`.
      const wrapper = {
        type: 'calloutContent',
        children: content,
        data: { hName: 'div', hProperties: { className: ['callout-content'] } },
      }
      node.children = [
        titleNode,
        ...(content.length > 0 ? [wrapper as unknown as BlockContent] : []),
      ]
    })
  }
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
