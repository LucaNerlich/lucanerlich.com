// Generate the browsable changelog page from the canonical CHANGELOG.md.
// The docs page needs frontmatter (title, slug, hidden), so it is written
// rather than symlinked. Runs before dev and build so the page cannot drift.

import {readFileSync, writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const sourcePath = `${root}CHANGELOG.md`
const targetPath = `${root}docs/changelog.md`

const frontmatter = `---
title: Changelog
description: Release history for lucanerlich.com.
slug: /changelog
hidden: true
---

`

const source = readFileSync(sourcePath, 'utf8').trimEnd()
const next = `${frontmatter}${source}\n`

let current = ''
try {
    current = readFileSync(targetPath, 'utf8')
} catch {
    // First run: the generated page does not exist yet.
}

if (current !== next) {
    writeFileSync(targetPath, next)
    console.log('Synced docs/changelog.md from CHANGELOG.md')
}
