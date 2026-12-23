import { normalizePath } from './lib/path'

/**
 * Umami analytics: production hosts only, respect GPC/DNT, exclude query + hash
 * (splitter / playground `?s=`).
 *
 * Call `initUmami()` once from the client entry. Call `trackUmamiPageview()` for
 * the initial page and every SPA route change; views queue until the script loads.
 */

const UMAMI_HOST = 'https://umami.lucanerlich.com'
const WEBSITE_ID = 'ab006768-36c5-487b-a95a-3f5bbfca2cc3'

type UmamiTracker = {
    track: (payload?: Record<string, unknown> | ((props: Record<string, unknown>) => Record<string, unknown>)) => void
}

declare global {
    interface Window {
        umami?: UmamiTracker
        doNotTrack?: string
    }

    interface Navigator {
        globalPrivacyControl?: boolean
    }
}

let initialized = false
let pendingPageviews: Array<{pathname: string; title?: string}> = []

function isProductionHost(hostname: string): boolean {
    return hostname === 'lucanerlich.com' || hostname === 'www.lucanerlich.com'
}

function isPrivacyOptedOut(): boolean {
    return (
        navigator.globalPrivacyControl === true ||
        navigator.doNotTrack === '1' ||
        window.doNotTrack === '1'
    )
}

/** Inject the Umami script once (prod + no GPC/DNT). Safe to call repeatedly. */
export function initUmami(): void {
    if (typeof window === 'undefined' || initialized) return
    initialized = true

    const {hostname} = window.location
    if (!isProductionHost(hostname)) {
        console.debug('Skipping umami tracking outside production')
        return
    }
    if (isPrivacyOptedOut()) {
        console.debug('Skipping umami tracking: privacy opt-out signal is set')
        return
    }

    const umamiScript = document.createElement('script')
    umamiScript.src = `${UMAMI_HOST}/script.js`
    umamiScript.async = false
    umamiScript.defer = true
    umamiScript.setAttribute('data-website-id', WEBSITE_ID)
    // Manual tracking below owns initial + SPA navigations; avoid double-counting.
    umamiScript.setAttribute('data-auto-track', 'false')
    // Splitter keeps a whole session in `?s=`; shared links must not reach analytics.
    umamiScript.setAttribute('data-exclude-search', 'true')
    umamiScript.setAttribute('data-exclude-hash', 'true')
    umamiScript.addEventListener('load', () => {
        const pageviews = pendingPageviews
        pendingPageviews = []
        for (const pageview of pageviews) {
            sendPageview(pageview.pathname, pageview.title)
        }
    })
    document.head.appendChild(umamiScript)
}

function sendPageview(pathname: string, title?: string): void {
    const track = window.umami?.track
    if (typeof track !== 'function') return

    const url = normalizePath(pathname)
    track((props) => ({
        ...props,
        url,
        title: title ?? document.title,
    }))
}

/**
 * Record a pageview for the current SPA route. No-ops outside production or when
 * opted out; queues the latest pageview until the script has loaded.
 */
export function trackUmamiPageview(pathname: string, title?: string): void {
    if (typeof window === 'undefined') return
    if (!isProductionHost(window.location.hostname) || isPrivacyOptedOut()) return

    if (typeof window.umami?.track !== 'function') {
        pendingPageviews.push({pathname, title})
        return
    }
    sendPageview(pathname, title)
}
