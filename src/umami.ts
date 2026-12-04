/**
 * Umami analytics — same behaviour as the old Docusaurus `umami.js` client module:
 * production hosts only, respect GPC/DNT, exclude query + hash (splitter `?s=`).
 *
 * Call `initUmami()` once from the client entry. Call `trackUmamiPageview()` on
 * SPA navigations so soft route changes are counted.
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
    // Splitter keeps a whole session in `?s=`; shared links must not reach analytics.
    umamiScript.setAttribute('data-exclude-search', 'true')
    umamiScript.setAttribute('data-exclude-hash', 'true')
    document.head.appendChild(umamiScript)
}

/**
 * Record a pageview for the current SPA route. No-ops when Umami did not load
 * (non-prod / opted out / script not ready yet).
 */
export function trackUmamiPageview(pathname: string, title?: string): void {
    if (typeof window === 'undefined') return
    if (!isProductionHost(window.location.hostname) || isPrivacyOptedOut()) return

    const track = window.umami?.track
    if (typeof track !== 'function') return

    const url = pathname.endsWith('/') || pathname === '/' ? pathname : `${pathname}/`
    track((props) => ({
        ...props,
        url,
        title: title ?? document.title,
    }))
}
