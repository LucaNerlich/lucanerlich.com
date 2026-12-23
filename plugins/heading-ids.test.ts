import assert from 'node:assert/strict'
import {describe, it} from 'node:test'
import type {Root} from 'mdast'
import rehypeSlug from 'rehype-slug'
import rehypeStringify from 'rehype-stringify'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import {unified} from 'unified'
import {remarkHeadingIds} from './heading-ids.ts'
import {extractSearchTree} from './search-chunk.ts'

describe('explicit heading ids', () => {
    it('keep explicit ids and give colliding auto headings distinct DOM ids', async () => {
        let headings: Array<{id: string}> = []
        const file = await unified()
            .use(remarkParse)
            .use(remarkHeadingIds)
            .use(() => (tree: Root) => {
                headings = extractSearchTree(tree, {
                    description: '',
                    stripLeadingH1: true,
                }).headings
            })
            .use(remarkRehype)
            .use(rehypeSlug)
            .use(rehypeStringify)
            .process('## Foo {#foo}\n\n## Foo\n\nBody')
        const html = String(file)
        const ids = [...html.matchAll(/<h2 id="([^"]+)"/g)].map((m) => m[1])
        assert.deepEqual(ids, ['foo', 'foo-1'])
        assert.deepEqual(
            headings.map((heading) => heading.id),
            ['foo', 'foo-1'],
        )
    })

    it('deduplicates explicit ids after earlier auto and explicit headings', async () => {
        let headings: Array<{id: string}> = []
        const file = await unified()
            .use(remarkParse)
            .use(remarkHeadingIds)
            .use(() => (tree: Root) => {
                headings = extractSearchTree(tree, {
                    description: '',
                    stripLeadingH1: true,
                }).headings
            })
            .use(remarkRehype)
            .use(rehypeSlug)
            .use(rehypeStringify)
            .process('## Foo\n\n## Foo {#foo}\n\n## Bar {#bar}\n\n## Baz {#bar}\n\nBody')
        const html = String(file)
        const ids = [...html.matchAll(/<h2 id="([^"]+)"/g)].map((m) => m[1])
        assert.deepEqual(ids, ['foo', 'foo-1', 'bar', 'bar-1'])
        assert.deepEqual(
            headings.map((heading) => heading.id),
            ['foo', 'foo-1', 'bar', 'bar-1'],
        )
    })

    it('reserves explicit ids on headings with empty text', async () => {
        let headings: Array<{id: string}> = []
        const file = await unified()
            .use(remarkParse)
            .use(remarkHeadingIds)
            .use(() => (tree: Root) => {
                headings = extractSearchTree(tree, {
                    description: '',
                    stripLeadingH1: true,
                }).headings
            })
            .use(remarkRehype)
            .use(rehypeSlug)
            .use(rehypeStringify)
            .process('## {#foo}\n\n## Foo\n\n## Bar {#bar}\n\n## Baz {#bar}\n\nBody')
        const html = String(file)
        const ids = [...html.matchAll(/<h2 id="([^"]+)"/g)].map((m) => m[1])
        assert.deepEqual(ids, ['foo', 'foo-1', 'bar', 'bar-1'])
        assert.deepEqual(
            headings.map((heading) => heading.id),
            ['foo-1', 'bar', 'bar-1'],
        )
    })
})
