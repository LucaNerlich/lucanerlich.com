import assert from 'node:assert/strict'
import {describe, it} from 'node:test'
import {render} from 'pele'
import {
    PELE_ARCHITECTURE_ICON_NAMES,
    peleArchitectureIcon,
} from './pele-architecture-icons.ts'

const ARCH_SOURCE = `architecture-beta
    group edge(cloud)[Cloud edge]
    group data(cloud)[Data plane]

    service dns(internet)[DNS] in edge
    service lb(server)[Load balancer] in edge
    service api(server)[API] in edge
    service db(database)[Postgres] in data
    service files(disk)[Object store] in data
    service user(internet)[User]

    user:R -- L:dns
    dns:R -- L:lb
    lb:R -- L:api
    api:B -- T:db
    api:R -- L:files
`

describe('peleArchitectureIcon', () => {
    it('covers the cookbook icon names', () => {
        for (const name of PELE_ARCHITECTURE_ICON_NAMES) {
            if (name === 'blank') {
                assert.equal(peleArchitectureIcon(name), '')
                continue
            }
            const markup = peleArchitectureIcon(name)
            assert.ok(markup, name)
            assert.match(markup!, /^<path d="/)
            assert.match(markup!, /stroke="var\(--_fg\)"/)
        }
        assert.equal(peleArchitectureIcon('fa:fa-car'), null)
        assert.equal(peleArchitectureIcon('constructor'), null)
        assert.equal(peleArchitectureIcon('__proto__'), null)
    })

    it('renders architecture-beta icons with path glyphs via Pele', () => {
        const {svg} = render(ARCH_SOURCE, {icons: peleArchitectureIcon})
        assert.equal((svg.match(/class="pele-icon"/g) || []).length, 8)
        for (const name of [
            'cloud',
            'internet',
            'server',
            'database',
            'disk',
        ]) {
            assert.match(
                svg,
                new RegExp(
                    `data-icon="${name}"[^>]*>\\s*<path d="`,
                ),
            )
        }
    })
})
