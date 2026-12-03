import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import remarkParse from 'remark-parse'
import { unified } from 'unified'
import {
  DEMO_SHORTCODE_RE,
  demoPlaceholderHtml,
  parseDemoShortcode,
  remarkDemoShortcodes,
} from './demo-shortcode.ts'
import type { Html, Root } from 'mdast'

describe('demo shortcode parsing', () => {
  it('matches a sole shortcode paragraph', () => {
    assert.equal(parseDemoShortcode('{{demo:CounterDemo}}'), 'CounterDemo')
    assert.equal(parseDemoShortcode('  {{demo:FlexboxDemo}}  '), 'FlexboxDemo')
    assert.equal(parseDemoShortcode('see {{demo:CounterDemo}}'), null)
    assert.equal(DEMO_SHORTCODE_RE.test('{{demo:Bad-Name}}'), false)
  })

  it('builds a stable placeholder element', () => {
    assert.equal(
      demoPlaceholderHtml('CounterDemo'),
      '<div class="demo-island" data-demo="CounterDemo"><span class="demo-island-fallback">Interactive demo</span></div>',
    )
  })
})

describe('remarkDemoShortcodes', () => {
  const knownDemos = new Set(['CounterDemo'])

  async function run(source: string, sourceRel = 'demos/islands.md'): Promise<Root> {
    const processor = unified()
      .use(remarkParse)
      .use(remarkDemoShortcodes, { sourceRel, knownDemos })
    const tree = processor.parse(source)
    await processor.run(tree)
    return tree
  }

  it('replaces a sole-paragraph shortcode with an HTML placeholder', async () => {
    const tree = await run('Intro.\n\n{{demo:CounterDemo}}\n\nOutro.\n')
    const htmlNodes = tree.children.filter((node): node is Html => node.type === 'html')
    assert.equal(htmlNodes.length, 1)
    assert.equal(htmlNodes[0].value, demoPlaceholderHtml('CounterDemo'))
  })

  it('fails the build for an unknown demo name', async () => {
    await assert.rejects(
      () => run('{{demo:MissingDemo}}\n'),
      /unknown demo "MissingDemo"/,
    )
  })

  it('fails when a shortcode is not alone in its paragraph', async () => {
    await assert.rejects(
      () => run('Try {{demo:CounterDemo}} here.\n'),
      /must be alone in its own paragraph/,
    )
  })

  it('allows documenting the shortcode inside a fenced code block', async () => {
    const tree = await run('```md\n{{demo:CounterDemo}}\n```\n')
    assert.equal(tree.children[0]?.type, 'code')
  })
})
