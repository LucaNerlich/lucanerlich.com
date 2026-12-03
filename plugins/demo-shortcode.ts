import { toString as mdastToString } from 'mdast-util-to-string'
import { visit } from 'unist-util-visit'
import type { Html, Paragraph, Root, Text } from 'mdast'
import { DEMO_NAMES } from '../src/demos/names.ts'

/** Sole-paragraph form: `{{demo:CounterDemo}}` */
export const DEMO_SHORTCODE_RE = /^\{\{demo:([A-Za-z][A-Za-z0-9]*)\}\}$/

/** Any occurrence of a demo shortcode (for leftover detection). */
export const DEMO_SHORTCODE_ANY_RE = /\{\{demo:([A-Za-z][A-Za-z0-9]*)\}\}/

export function knownDemoNames(): ReadonlySet<string> {
  return new Set<string>(DEMO_NAMES)
}

export function demoPlaceholderHtml(name: string): string {
  return [
    `<div class="demo-island" data-demo="${name}">`,
    `<span class="demo-island-fallback">Interactive demo</span>`,
    `</div>`,
  ].join('')
}

export function parseDemoShortcode(text: string): string | null {
  const match = DEMO_SHORTCODE_RE.exec(text.trim())
  return match ? match[1] : null
}

export interface RemarkDemoShortcodesOptions {
  sourceRel: string
  knownDemos: ReadonlySet<string>
}

/**
 * Replaces a paragraph that contains only `{{demo:Name}}` with a stable
 * placeholder element for client island hydration. Unknown names or shortcodes
 * that are not alone in a paragraph fail the build.
 */
export function remarkDemoShortcodes(options: RemarkDemoShortcodesOptions) {
  return (tree: Root) => {
    visit(tree, 'paragraph', (node: Paragraph, index, parent) => {
      if (index === undefined || parent === undefined) return

      const name = parseDemoShortcode(mdastToString(node))
      if (!name) return

      if (!options.knownDemos.has(name)) {
        const known = [...options.knownDemos].sort().join(', ') || '(none)'
        throw new Error(
          `[docs] ${options.sourceRel}: unknown demo "${name}". Known demos: ${known}`,
        )
      }

      parent.children[index] = {
        type: 'html',
        value: demoPlaceholderHtml(name),
      } as Html
    })

    visit(tree, 'text', (node: Text) => {
      const match = DEMO_SHORTCODE_ANY_RE.exec(node.value)
      DEMO_SHORTCODE_ANY_RE.lastIndex = 0
      if (!match) return

      throw new Error(
        `[docs] ${options.sourceRel}: demo shortcode {{demo:${match[1]}}} must be alone in its own paragraph`,
      )
    })
  }
}
