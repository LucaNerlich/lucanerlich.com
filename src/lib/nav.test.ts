import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { NavNode } from './content.ts'
import {
  allFolderIds,
  ancestorFolderIds,
  defaultExpandedFolderIds,
  flattenNav,
  folderIdsForRoute,
  initialCollapsedFolders,
} from './nav.ts'

const nav: NavNode[] = [
  {
    type: 'folder',
    id: 'folder:algebra',
    title: 'Algebra',
    route: '/algebra/',
    children: [
      {
        type: 'page',
        id: 'algebra/linear',
        title: 'Linear',
        route: '/algebra/linear/',
      },
      {
        type: 'folder',
        id: 'folder:algebra/advanced',
        title: 'Advanced',
        route: '/algebra/advanced/',
        children: [
          {
            type: 'page',
            id: 'algebra/advanced/matrix',
            title: 'Matrix',
            route: '/algebra/advanced/matrix/',
          },
          {
            type: 'folder',
            id: 'folder:algebra/advanced/deep',
            title: 'Deep',
            route: '/algebra/advanced/deep/',
            children: [
              {
                type: 'page',
                id: 'algebra/advanced/deep/tensor',
                title: 'Tensor',
                route: '/algebra/advanced/deep/tensor/',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    type: 'folder',
    id: 'folder:arithmetic',
    title: 'Arithmetic',
    route: '/arithmetic/',
    expanded: true,
    children: [
      {
        type: 'page',
        id: 'arithmetic/fractions',
        title: 'Fractions',
        route: '/arithmetic/fractions/',
      },
      {
        type: 'folder',
        id: 'folder:arithmetic/extra',
        title: 'Extra',
        route: '/arithmetic/extra/',
        children: [
          {
            type: 'page',
            id: 'arithmetic/extra/more',
            title: 'More',
            route: '/arithmetic/extra/more/',
          },
        ],
      },
    ],
  },
]

describe('initialCollapsedFolders', () => {
  it('collapses every nesting level in shared chrome (empty route)', () => {
    const collapsed = initialCollapsedFolders(nav, '')
    assert.equal(collapsed.has('folder:algebra'), true)
    assert.equal(collapsed.has('folder:algebra/advanced'), true)
    assert.equal(collapsed.has('folder:algebra/advanced/deep'), true)
    // Parent opted in via expanded: true…
    assert.equal(collapsed.has('folder:arithmetic'), false)
    // …but nested children still default collapsed.
    assert.equal(collapsed.has('folder:arithmetic/extra'), true)
  })

  it('keeps only ancestors of the current route open', () => {
    const collapsed = initialCollapsedFolders(nav, '/algebra/advanced/deep/tensor/')
    assert.equal(collapsed.has('folder:algebra'), false)
    assert.equal(collapsed.has('folder:algebra/advanced'), false)
    assert.equal(collapsed.has('folder:algebra/advanced/deep'), false)
    assert.equal(collapsed.has('folder:arithmetic/extra'), true)
  })

  it('lists every folder id including nested', () => {
    assert.deepEqual(allFolderIds(nav).sort(), [
      'folder:algebra',
      'folder:algebra/advanced',
      'folder:algebra/advanced/deep',
      'folder:arithmetic',
      'folder:arithmetic/extra',
    ])
  })

  it('finds only folders with expanded: true', () => {
    assert.deepEqual(defaultExpandedFolderIds(nav), ['folder:arithmetic'])
  })

  it('finds ancestor folder ids through nested folders', () => {
    assert.deepEqual(ancestorFolderIds(nav, '/algebra/advanced/matrix/'), [
      'folder:algebra',
      'folder:algebra/advanced',
    ])
  })

  it('opens the active folder and its ancestors on an index route', () => {
    const collapsed = initialCollapsedFolders(nav, '/algebra/advanced/')
    assert.equal(collapsed.has('folder:algebra'), false)
    assert.equal(collapsed.has('folder:algebra/advanced'), false)
    assert.equal(collapsed.has('folder:algebra/advanced/deep'), true)
  })

  it('finds folder index routes with their ancestors', () => {
    assert.deepEqual(folderIdsForRoute(nav, '/algebra/'), ['folder:algebra'])
    assert.deepEqual(folderIdsForRoute(nav, '/algebra/advanced/'), [
      'folder:algebra',
      'folder:algebra/advanced',
    ])
    assert.deepEqual(folderIdsForRoute(nav, ''), [])
  })
})

describe('flattenNav', () => {
  it('includes folder index routes before their children', () => {
    assert.deepEqual(
      flattenNav(nav).map((page) => page.route),
      [
        '/algebra/',
        '/algebra/linear/',
        '/algebra/advanced/',
        '/algebra/advanced/matrix/',
        '/algebra/advanced/deep/',
        '/algebra/advanced/deep/tensor/',
        '/arithmetic/',
        '/arithmetic/fractions/',
        '/arithmetic/extra/',
        '/arithmetic/extra/more/',
      ],
    )
  })
})
