import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { buildNavigation } from './docs.ts'

type Pages = Parameters<typeof buildNavigation>[0]
type Folders = Parameters<typeof buildNavigation>[1]

function page(rel: string, title: string): Pages[number] {
  const segments = rel.replace(/\.md$/, '').split('/')
  const isIndex = segments.at(-1) === 'index'
  const folderSegments = segments.slice(0, -1)
  const route = isIndex
    ? folderSegments.length > 0
      ? `/${folderSegments.join('/')}`
      : '/'
    : `/${segments.join('/')}`
  return {
    raw: {
      absPath: `/docs/${rel}`,
      rel,
      route,
      segments,
      folderSegments,
      isIndex,
      title,
      description: '',
      order: 1000,
      draft: false,
      hidden: false,
      searchable: true,
      body: '',
      markdown: '',
      anchors: [],
    },
    html: '',
    headings: [],
    chunks: [],
    description: '',
  }
}

describe('buildNavigation', () => {
  it('turns a folder with only an index page into a page link', () => {
    const pages = [
      page('api/index.md', 'API'),
      page('api/auth.md', 'Auth'),
      page('faq/index.md', 'Questions'),
      page('guides/index.md', 'Summary'),
    ]
    const folders: Folders = new Map([['guides', { title: 'Guides', color: '#f00' }]])

    assert.deepEqual(buildNavigation(pages, folders, { title: 'Site', description: '' }), [
      {
        type: 'folder',
        id: 'folder:api',
        title: 'Api',
        route: '/api',
        children: [{ type: 'page', id: 'page:/api/auth', title: 'Auth', route: '/api/auth' }],
      },
      // No config title: falls back to the index page title.
      { type: 'page', id: 'page:/faq', title: 'Questions', route: '/faq' },
      // Config title wins over the index page title; folder color carries over.
      { type: 'page', id: 'page:/guides', title: 'Guides', route: '/guides', color: '#f00' },
    ])
  })
})
