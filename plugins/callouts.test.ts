import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import rehypeStringify from 'rehype-stringify'
import { unified } from 'unified'
import { createDocsAssets, createImageIndex } from './doc-images.ts'
import { createPageIndex, remarkObsidian } from './obsidian.ts'

const stubContext = {
  sourceRel: 'guide.md',
  pages: createPageIndex([], new Set()),
  images: createImageIndex([], new Set()),
  assets: createDocsAssets('/tmp', '/'),
  logger: { warn() {} },
}

async function render(source: string): Promise<string> {
  const file = await unified()
    .use(remarkParse)
    .use(remarkObsidian, stubContext)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeStringify, { allowDangerousHtml: true })
    .process(source)
  return String(file)
}

describe('remarkObsidian callouts', () => {
  it('renders a tip alert with default title', async () => {
    const html = await render('> [!tip]\n> Keep bodies short.')
    assert.match(html, /class="callout"/)
    assert.match(html, /data-callout="tip"/)
    assert.match(html, /class="callout-title"[^>]*>Tip</)
    assert.match(html, /class="callout-content"/)
    assert.match(html, /Keep bodies short\./)
    assert.doesNotMatch(html, /\[!tip\]/)
  })

  it('renders GitHub-style uppercase NOTE alerts', async () => {
    const html = await render('> [!NOTE]\n> Plain note body.')
    assert.match(html, /data-callout="note"/)
    // Default title uses the typed token with sentence case (`Note`), not the source casing.
    assert.match(html, /class="callout-title"[^>]*>Note</)
  })

  it('renders custom titles and caution→warning mapping', async () => {
    const html = await render('> [!caution] A few honest caveats\n>\n> - One\n> - Two')
    assert.match(html, /data-callout="warning"/)
    assert.match(html, /A few honest caveats/)
    assert.match(html, /<li>One<\/li>/)
  })

  it('leaves ordinary blockquotes alone', async () => {
    const html = await render('> Just a quote.')
    assert.doesNotMatch(html, /callout/)
    assert.match(html, /<blockquote>/)
  })
})
