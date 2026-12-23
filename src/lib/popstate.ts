export type PopStatePlan =
    | { kind: 'same'; nextHash: string | null }
    | { kind: 'fetch' }
    | { kind: 'other' }

/** Decide how popstate should update the route without refetching same-page HTML. */
export function planPopState(
    current: { pathname: string; hash: string },
    pathname: string,
    hash: string,
    hasPage: boolean,
): PopStatePlan {
    if (current.pathname === pathname) {
        return { kind: 'same', nextHash: current.hash !== hash ? hash : null }
    }
    return hasPage ? { kind: 'fetch' } : { kind: 'other' }
}
