import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { normalizeRoute, routeFromFilePath } from './routes.ts'

describe('normalizeRoute', () => {
  it('adds leading and trailing slashes', () => {
    assert.equal(normalizeRoute('examples/custom-slug'), '/examples/custom-slug/')
    assert.equal(normalizeRoute('/examples/custom-slug'), '/examples/custom-slug/')
    assert.equal(normalizeRoute('/examples/custom-slug/'), '/examples/custom-slug/')
  })

  it('keeps the site root as /', () => {
    assert.equal(normalizeRoute('/'), '/')
  })

  it('collapses duplicate slashes', () => {
    assert.equal(normalizeRoute('//examples//custom-slug//'), '/examples/custom-slug/')
  })

  it('rejects empty and absolute URLs', () => {
    assert.throws(() => normalizeRoute(''), /must not be empty/)
    assert.throws(() => normalizeRoute('https://example.com/x/'), /site path/)
  })
})

describe('routeFromFilePath', () => {
  it('maps files and indexes to trailing-slash routes', () => {
    assert.equal(routeFromFilePath('index', true), '/')
    assert.equal(routeFromFilePath('arithmetic/fractions', false), '/arithmetic/fractions/')
    assert.equal(routeFromFilePath('algebra/index', true), '/algebra/')
    assert.equal(routeFromFilePath('demos/08-slug-example', false), '/demos/08-slug-example/')
  })
})
