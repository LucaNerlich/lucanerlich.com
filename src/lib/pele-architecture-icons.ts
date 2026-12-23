/**
 * Pele architecture-beta built-in icon glyphs.
 *
 * Pele draws these when no `icons` option is passed. We still pass this
 * resolver from docs render and the playground mount so nested icon SVGs
 * stay explicit, testable, and aligned with the cookbook names
 * (`cloud`, `database`, `disk`, `internet`, `server`, `blank`).
 *
 * Markup matches Pele's internal builtin paths (stroke via `--_fg`).
 * Unknown names return `null` so Pele can fall through; `blank` is an
 * intentional empty slot.
 */

const PATHS: Readonly<Record<string, string>> = {
    database:
        'M4 6a8 3 0 1 0 16 0a8 3 0 1 0-16 0M4 6v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0',
    server:
        'M3 4h18v7H3zM3 13h18v7H3zM7 7.5h.01M7 16.5h.01M11 7.5h6M11 16.5h6',
    disk: 'M5 3h14v18H5zM12 6.5a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 10.5h.01M8 18h3',
    internet:
        'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M3 12h18M12 3a13 13 0 0 0 0 18M12 3a13 13 0 0 1 0 18',
    cloud: 'M7 18a4 4 0 0 1-.5-7.97A6 6 0 0 1 18 9.5a4.25 4.25 0 0 1-.5 8.5z',
}

export const PELE_ARCHITECTURE_ICON_NAMES = [
    'cloud',
    'database',
    'disk',
    'internet',
    'server',
    'blank',
] as const

export type PeleArchitectureIconName =
    (typeof PELE_ARCHITECTURE_ICON_NAMES)[number]

/** Trusted SVG markup for a Pele architecture icon name, or null if unknown. */
export function peleArchitectureIcon(
    name: string,
): string | null | undefined {
    if (name === 'blank') return ''
    if (!Object.prototype.hasOwnProperty.call(PATHS, name)) return null
    const path = PATHS[name]
    return `<path d="${path}" stroke="var(--_fg)" stroke-width="1.5"/>`
}
