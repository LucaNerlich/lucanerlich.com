import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import Fuse from 'fuse.js'
import {
    SEARCH_TEXT_MAX,
    buildSearchItems,
    compactSearchItem,
    extractSearchChunks,
    windowSearchText,
} from './search-chunk.ts'

describe('windowSearchText', () => {
    it('returns a single window under the cap', () => {
        assert.deepEqual(windowSearchText('short body'), ['short body'])
    })

    it('hard-caps long text at SEARCH_TEXT_MAX', () => {
        const body = `HEAD-${'a'.repeat(SEARCH_TEXT_MAX)}-TAIL-UNIQUE`
        const windows = windowSearchText(body)
        assert.equal(windows.length, 1)
        assert.equal(windows[0].length, SEARCH_TEXT_MAX)
        assert.equal(windows[0], body.slice(0, SEARCH_TEXT_MAX))
        assert.ok(!windows[0].includes('TAIL-UNIQUE'))
    })
})

describe('extractSearchChunks', () => {
    it('flushes on h3 so deep headings get their own route slug', () => {
        const chunks = extractSearchChunks(`# Page

## Parent

Intro under h2.

### Nested topic

Unique phrase about nested widgets.

## Other

Trailing.
`)
        const nested = chunks.find((chunk) => chunk.section === 'Nested topic')
        assert.ok(nested)
        assert.equal(nested?.slug, 'nested-topic')
        assert.match(nested?.text ?? '', /nested widgets/)
        assert.ok(chunks.some((chunk) => chunk.section === 'Parent'))
        assert.ok(chunks.some((chunk) => chunk.section === 'Other'))
    })

    it('caps long section bodies at SEARCH_TEXT_MAX', () => {
        const filler = 'word '.repeat(400)
        const chunks = extractSearchChunks(`## Long

${filler}
`)
        assert.equal(chunks.length, 1)
        assert.ok(chunks[0].text.length <= SEARCH_TEXT_MAX)
        assert.equal(chunks[0].section, 'Long')
    })

    it('falls back to the page description when the body is empty', () => {
        const chunks = extractSearchChunks('', 'Fallback description')
        assert.deepEqual(chunks, [{ section: '', text: 'Fallback description' }])
    })
})

describe('buildSearchItems', () => {
    it('omits pages with searchable=false and keeps hidden pages when searchable', () => {
        const items = buildSearchItems([
            {
                searchable: false,
                route: '/secret/',
                title: 'Secret',
                breadcrumbTitles: ['Docs', 'Secret'],
                chunks: [{ section: 'Secret', text: 'should not index' }],
            },
            {
                searchable: true,
                route: '/apps/',
                title: 'Apps',
                breadcrumbTitles: ['Docs', 'Apps'],
                chunks: [{ section: 'Apps', slug: 'overview', text: 'splitter playground' }],
            },
        ])

        assert.equal(items.length, 1)
        assert.equal(items[0].route, '/apps/#overview')
        assert.equal(items[0].title, 'Apps')
        assert.equal(items[0].section, undefined)
        assert.equal(items[0].breadcrumb, 'Docs / Apps')
        assert.ok(!items.some((item) => item.route.startsWith('/secret/')))
    })

    it('omits empty section and breadcrumb fields via compactSearchItem', () => {
        const item = compactSearchItem({
            id: '1',
            route: '/',
            title: 'Home',
            section: '',
            text: 'hello',
            breadcrumb: '',
        })
        assert.equal(item.section, undefined)
        assert.equal(item.breadcrumb, undefined)
        assert.equal(item.text, 'hello')
    })
})

describe('Fuse smoke', () => {
    it('ranks a deep h3 phrase as the top hit', () => {
        const items = buildSearchItems([
            {
                searchable: true,
                route: '/guide/',
                title: 'Guide',
                breadcrumbTitles: ['Guide'],
                chunks: extractSearchChunks(`## Setup

Generic setup notes.

### Widget registry

Register widgets with the closed demo registry.

## Other

Unrelated.
`),
            },
        ])

        const fuse = new Fuse(items, {
            keys: [
                { name: 'title', weight: 0.5 },
                { name: 'section', weight: 0.3 },
                { name: 'text', weight: 0.15 },
                { name: 'breadcrumb', weight: 0.05 },
            ],
            threshold: 0.36,
            ignoreLocation: true,
            minMatchCharLength: 2,
            includeMatches: true,
            includeScore: true,
        })

        const results = fuse.search('demo registry')
        assert.ok(results.length > 0)
        assert.match(results[0].item.route, /#widget-registry$/)
        assert.ok(results[0].matches?.some((match) => match.key === 'text' || match.key === 'section'))
    })
})
