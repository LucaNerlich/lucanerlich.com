import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { parseThemeConfig, renderThemeCss } from './theme.ts'

describe('theme config', () => {
  it('returns nothing when no overrides are configured', () => {
    assert.equal(parseThemeConfig(undefined, 'docs/config.yaml'), undefined)
    assert.equal(parseThemeConfig({}, 'docs/config.yaml'), undefined)
    assert.equal(parseThemeConfig({ light: {} }, 'docs/config.yaml'), undefined)
    assert.equal(renderThemeCss(undefined), '')
  })

  it('renders light and dark token overrides', () => {
    const theme = parseThemeConfig(
      {
        light: { accent: '#ff0000', '--accent-strong': 'rgb(1 2 3)' },
        dark: { bg: 'color-mix(in srgb, #000 50%, #fff)' },
      },
      'docs/config.yaml',
    )

    assert.equal(
      renderThemeCss(theme),
      [
        '/* Theme overrides from docs/config.yaml */',
        ':root {',
        '  --accent: #ff0000;',
        '  --accent-strong: rgb(1 2 3);',
        '}',
        'html[data-theme="dark"] {',
        '  --bg: color-mix(in srgb, #000 50%, #fff);',
        '}',
        '',
      ].join('\n'),
    )
  })

  it('rejects unknown modes and tokens', () => {
    assert.throws(
      () => parseThemeConfig({ sepia: { accent: '#fff' } }, 'docs/config.yaml'),
      /unknown theme mode "sepia"/,
    )
    assert.throws(
      () => parseThemeConfig({ light: { nope: '#fff' } }, 'docs/config.yaml'),
      /unknown theme token "nope"/,
    )
  })

  it('rejects duplicate tokens with and without the prefix', () => {
    assert.throws(
      () => parseThemeConfig({ light: { accent: '#fff', '--accent': '#000' } }, 'docs/config.yaml'),
      /set more than once/,
    )
  })

  it('rejects values that could escape the declaration', () => {
    assert.throws(
      () => parseThemeConfig({ light: { accent: '#fff; } body { display: none' } }, 'x'),
      /single CSS value/,
    )
    assert.throws(
      () => parseThemeConfig({ light: { accent: '#fff\n--bg: red' } }, 'x'),
      /single CSS value/,
    )
    assert.throws(
      () => parseThemeConfig({ light: { accent: 'red /*' } }, 'x'),
      /single CSS value/,
    )
  })

  it('rejects non-string values', () => {
    assert.throws(
      () => parseThemeConfig({ light: { accent: 1 } }, 'docs/config.yaml'),
      /CSS value string/,
    )
  })
})
