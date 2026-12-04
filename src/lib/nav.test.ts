import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { NavNode } from './content.ts'
import {
  allFolderIds,
  ancestorFolderIds,
  initialCollapsedFolders,
} from './nav.ts'

const nav: NavNode[] = [
  {
    type: 'folder',
    id: 'algebra',
    title: 'Algebra',
    children: [
      {
        type: 'page',
        id: 'algebra/linear',
        title: 'Linear',
        route: '/algebra/linear/',
      },
      {
        type: 'folder',
        id: 'algebra/advanced',
        title: 'Advanced',
        children: [
          {
            type: 'page',
            id: 'algebra/advanced/matrix',
            title: 'Matrix',
            route: '/algebra/advanced/matrix/',
          },
        ],
      },
    ],
  },
  {
    type: 'folder',
    id: 'arithmetic',
    title: 'Arithmetic',
    children: [
      {
        type: 'page',
        id: 'arithmetic/fractions',
        title: 'Fractions',
        route: '/arithmetic/fractions/',
      },
    ],
  },
]

describe('initialCollapsedFolders', () => {
  it('keeps only ancestors of the current route open', () => {
    const collapsed = initialCollapsedFolders(nav, '/algebra/advanced/matrix/')
    assert.equal(collapsed.has('algebra'), false)
    assert.equal(collapsed.has('algebra/advanced'), false)
    assert.equal(collapsed.has('arithmetic'), true)
  })

  it('lists every folder id', () => {
    assert.deepEqual(allFolderIds(nav).sort(), [
      'algebra',
      'algebra/advanced',
      'arithmetic',
    ])
  })

  it('finds ancestor folder ids', () => {
    assert.deepEqual(ancestorFolderIds(nav, '/arithmetic/fractions/'), ['arithmetic'])
  })
})
