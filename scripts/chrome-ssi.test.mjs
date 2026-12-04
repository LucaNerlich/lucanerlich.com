import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  CHROME_SIDEBAR_INCLUDE,
  CHROME_TOPBAR_INCLUDE,
  expandSsiIncludes,
  replaceChromeWithIncludes,
} from './chrome-ssi.mjs'

describe('replaceChromeWithIncludes', () => {
  it('swaps exact chrome fragments for SSI includes', () => {
    const chrome = {
      topbar: '<header class="topbar">TOP</header>',
      sidebar: '<aside class="sidebar">NAV</aside>',
    }
    const body = `<div>${chrome.topbar}<main>Article</main>${chrome.sidebar}</div>`
    const next = replaceChromeWithIncludes(body, chrome)
    assert.equal(
      next,
      `<div>${CHROME_TOPBAR_INCLUDE}<main>Article</main>${CHROME_SIDEBAR_INCLUDE}</div>`,
    )
  })

  it('throws when chrome is missing', () => {
    assert.throws(() =>
      replaceChromeWithIncludes('<main>only</main>', {
        topbar: '<header></header>',
        sidebar: '<aside></aside>',
      }),
    )
  })
})

describe('expandSsiIncludes', () => {
  it('inlines virtual includes for preview', async () => {
    const files = {
      '/assets/chrome/topbar.html': '<header>T</header>',
      '/assets/chrome/sidebar.html': '<aside>S</aside>',
    }
    const html = `<div>${CHROME_TOPBAR_INCLUDE}${CHROME_SIDEBAR_INCLUDE}</div>`
    const expanded = await expandSsiIncludes(html, async (virtual) => files[virtual])
    assert.equal(expanded, '<div><header>T</header><aside>S</aside></div>')
  })
})
