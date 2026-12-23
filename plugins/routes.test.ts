import assert from 'node:assert/strict'
import {describe, it} from 'node:test'
import {normalizeRoute, resolvePageRoute, routeFromFilePath} from './routes.ts'
import {expandRedirects} from './redirects.ts'

describe('filesystem route validation', () => {
    it('fails invalid filename-derived routes with slug guidance', () => {
        const pathRoute = routeFromFilePath('AEM 6.5', false)
        assert.throws(
            () => resolvePageRoute(pathRoute, 'AEM 6.5.md'),
            /set a slug or rename the file/,
        )
    })

    it('accepts a frontmatter slug for an otherwise invalid path and valid paths as-is', () => {
        assert.equal(resolvePageRoute('/AEM 6.5', 'AEM 6.5.md', 'custom'), '/custom')
        assert.equal(
            resolvePageRoute(routeFromFilePath('aem/groovy', false), 'aem/groovy.md'),
            '/aem/groovy',
        )
        assert.equal(normalizeRoute('/foo//bar/'), '/foo/bar')
    })

    it('rejects dot and dot-dot segments', () => {
        assert.throws(() => normalizeRoute('../escape'), /must not contain/)
        assert.throws(() => normalizeRoute('/foo/..'), /must not contain/)
        assert.throws(() => normalizeRoute('/a/./b'), /must not contain/)
        assert.throws(() => resolvePageRoute('/', 'x.md', '../escape'), /must not contain/)
        assert.throws(
            () => expandRedirects([{from: '/../escape', to: '/'}]),
            /must not contain/,
        )
        assert.throws(
            () => expandRedirects([{from: '/old', to: '/foo/..'}]),
            /must not contain/,
        )
    })
})
