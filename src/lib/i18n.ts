export type Locale = 'en' | 'de'

export type MessageParams = Record<string, string | number>

export function detectLocale(): Locale {
    const browserLang = typeof navigator !== 'undefined' ? navigator.language : ''
    const htmlLang = typeof document !== 'undefined' ? document.documentElement.lang : ''
    const lang = (browserLang || htmlLang || 'en').toLowerCase()
    return lang.startsWith('de') ? 'de' : 'en'
}

export function interpolate(template: string, params?: MessageParams): string {
    let text = template
    for (const [name, value] of Object.entries(params ?? {})) {
        text = text.replaceAll(`{${name}}`, () => String(value))
    }
    return text
}
