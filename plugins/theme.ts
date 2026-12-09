/**
 * Theme overrides from the root `docs/config.yaml`.
 *
 * The renderer exposes its palette as CSS custom properties in `src/styles/tokens.css`.
 * A site can override individual color tokens without forking the stylesheet:
 *
 * ```yaml
 * theme:
 *   light:
 *     accent: "#d40000"
 *   dark:
 *     accent: "#ff4040"
 * ```
 *
 * Keys are token names without the `--` prefix (a prefixed key is accepted too).
 * Values are emitted verbatim as CSS declarations, so any valid CSS color works
 * (`#hex`, `rgb()`, `color-mix()`, `var(...)`).
 */

export const THEME_TOKENS = [
  'bg',
  'bg-subtle',
  'bg-muted',
  'bg-elevated',
  'text',
  'text-strong',
  'text-muted',
  'text-faint',
  'border',
  'border-strong',
  'accent',
  'accent-strong',
  'accent-bg',
  'accent-border',
  'code-bg',
  'code-border',
  'danger',
] as const

export type ThemeToken = (typeof THEME_TOKENS)[number]
export type ThemeColors = Partial<Record<ThemeToken, string>>

export interface ThemeConfig {
  light?: ThemeColors
  dark?: ThemeColors
}

const TOKEN_SET = new Set<string>(THEME_TOKENS)
/** Characters that would end a declaration, open a rule, or start a string/comment. */
const UNSAFE_VALUE_RE = /[;{}<>"'\\\r\n]/

export function parseThemeConfig(value: unknown, source: string): ThemeConfig | undefined {
  if (value === undefined || value === null) return undefined
  if (!isRecord(value)) {
    throw new Error(`[docs] ${source}: "theme" must be a map with "light" and/or "dark" colors`)
  }

  for (const key of Object.keys(value)) {
    if (key !== 'light' && key !== 'dark') {
      throw new Error(`[docs] ${source}: unknown theme mode "${key}" (use "light" or "dark")`)
    }
  }

  const theme: ThemeConfig = {}
  for (const mode of ['light', 'dark'] as const) {
    const raw = value[mode]
    if (raw === undefined || raw === null) continue
    if (!isRecord(raw)) {
      throw new Error(`[docs] ${source}: "theme.${mode}" must map token names to CSS values`)
    }

    const colors: ThemeColors = {}
    const seen = new Set<string>()
    for (const [rawToken, rawValue] of Object.entries(raw)) {
      const token = normalizeToken(rawToken, source)
      if (seen.has(token)) {
        throw new Error(`[docs] ${source}: "theme.${mode}.${token}" is set more than once`)
      }
      seen.add(token)
      colors[token] = parseCssValue(rawValue, `theme.${mode}.${token}`, source)
    }
    if (seen.size > 0) theme[mode] = colors
  }

  return theme.light || theme.dark ? theme : undefined
}

export function renderThemeCss(theme: ThemeConfig | undefined): string {
  const blocks: string[] = []
  if (theme?.light) blocks.push(renderBlock(':root', theme.light))
  if (theme?.dark) blocks.push(renderBlock('html[data-theme="dark"]', theme.dark))
  if (blocks.length === 0) return ''
  return `/* Theme overrides from docs/config.yaml */\n${blocks.join('\n')}\n`
}

function renderBlock(selector: string, colors: ThemeColors): string {
  const lines = THEME_TOKENS.filter((token) => colors[token] !== undefined).map(
    (token) => `  --${token}: ${colors[token]};`,
  )
  return `${selector} {\n${lines.join('\n')}\n}`
}

function normalizeToken(raw: string, source: string): ThemeToken {
  const token = raw.startsWith('--') ? raw.slice(2) : raw
  if (!TOKEN_SET.has(token)) {
    throw new Error(
      `[docs] ${source}: unknown theme token "${raw}". Known tokens: ${THEME_TOKENS.join(', ')}`,
    )
  }
  return token as ThemeToken
}

/** Validate a single CSS value used in generated markup or styles. */
export function parseCssValue(value: unknown, key: string, source: string): string {
  if (typeof value !== 'string') {
    throw new Error(`[docs] ${source}: "${key}" must be a CSS value string`)
  }
  const trimmed = value.trim()
  if (!trimmed) {
    throw new Error(`[docs] ${source}: "${key}" must not be empty`)
  }
  if (UNSAFE_VALUE_RE.test(trimmed) || trimmed.includes('/*')) {
    throw new Error(
      `[docs] ${source}: "${key}" must be a single CSS value without ; { } < > quotes, backslashes, comments or newlines`,
    )
  }
  return trimmed
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
