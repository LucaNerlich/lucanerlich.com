// URL-persisted Splitter session.
//
// Owns the persistence lifecycle that was previously hand-wired into the view:
//   - hydrate from the URL once on mount (falling back to localStorage) and
//     on browser navigation
//   - debounce writes back to the URL and localStorage on every state change
//   - guard against writing before the first hydrate has run
//   - skip the initial write when no valid state was read from the URL, so
//     fresh visits don't gain a junk query/hash and foreign URLs survive

import {useEffect, useReducer, useRef, useState} from 'react';
import type {Dispatch} from 'react';
import {replaceEncodedUrl} from '../../../lib/payload-codec';
import {decodeState, encodeState, readEncodedFromUrl} from './urlState';
import {getStorage, setStorage} from '../../../lib/storage';
import {applyAction} from './model';
import type {Action, AppState} from './types';
import {emptyState} from './types';

const STORAGE_KEY = 'splitter:v1';
const DEBOUNCE_MS = 150;

/**
 * Reads the `?s=` query param (see `SHARE_PARAM`), falling back to a legacy
 * `#…` hash so older shared links still open. Writes always use the query
 * param and clear the hash.
 */
const readUrl = (): string => readEncodedFromUrl(new URL(window.location.href));

const bump = (n: number): number => n + 1;

/**
 * Mount hydrate: read the first decodable payload from the URL, then
 * localStorage, and apply it unless the effect was cancelled or superseded.
 * Returns true only when a payload was applied.
 */
export const hydrateSession = async (
    hydrate: (decoded: AppState) => void,
    isCancelled: () => boolean,
): Promise<boolean> => {
    for (const read of [readUrl, () => getStorage(STORAGE_KEY)]) {
        try {
            const raw = read();
            if (!raw) continue;
            const decoded = await decodeState(raw);
            if (isCancelled()) return false;
            if (decoded) {
                hydrate(decoded);
                return true;
            }
        } catch {
            // A throwing store or decoder is skipped, not fatal: the next
            // store may still hold the session.
            continue;
        }
    }
    return false;
};

/** Encodes without rejecting, so a throwing codec cannot abort persistence. */
export const encodeQuietly = async (state: AppState): Promise<string | null> => {
    try {
        return await encodeState(state);
    } catch {
        return null;
    }
};

/**
 * Writes one payload to the URL and localStorage. A throwing URL write must
 * not stop the fallback, which exists for exactly the case where the URL is
 * unusable.
 */
export const writeSession = (encoded: string): void => {
    try {
        replaceEncodedUrl(encoded);
    } catch {
        // URL unavailable; localStorage still gets the payload.
    }
    setStorage(STORAGE_KEY, encoded);
};

export function useUrlState(): [AppState, Dispatch<Action>, boolean, number] {
    const [state, dispatch] = useReducer(applyAction, undefined, emptyState);
    const [ready, setReady] = useState(false);
    // Bumped by every HYDRATE, including the hook's own mount and `popstate`
    // hydrates, so local form state can be remounted.
    const [hydrations, setHydrations] = useState(0);
    const hadInitialStateRef = useRef(false);
    const wroteOnceRef = useRef(false);
    const userActedRef = useRef(false);
    const readyRef = useRef(false);
    const versionRef = useRef(0);

    // Drop UI actions until mount hydrate finishes. Otherwise a click during
    // a slow decode would be overwritten, or the write effect would persist
    // the empty/partial state over `?s=`.
    const dispatchUser: Dispatch<Action> = action => {
        if (!readyRef.current) return;
        versionRef.current += 1;
        userActedRef.current = true;
        if (action.type === 'HYDRATE') setHydrations(bump);
        dispatch(action);
    };

    useEffect(() => {
        let cancelled = false;
        const version = ++versionRef.current;
        void (async () => {
            // A valid shared link always wins; the fallback store only restores
            // the last session when the URL carries no usable state.
            const hydrated = await hydrateSession(
                decoded => {
                    setHydrations(bump);
                    dispatch({type: 'HYDRATE', state: decoded});
                },
                () => cancelled || versionRef.current !== version,
            );
            if (hydrated) hadInitialStateRef.current = true;
            if (!cancelled) {
                readyRef.current = true;
                setReady(true);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        // Writes go through replaceState. Back/forward between shared links
        // fires popstate (query) and, for legacy links, hashchange.
        let cancelled = false;
        const onNavigate = () => {
            const version = ++versionRef.current;
            void (async () => {
                const raw = readUrl();
                // An empty URL payload keeps the current state on purpose: it is
                // also the last session in the fallback store, so resetting here
                // would wipe it.
                if (!raw) return;
                const decoded = await decodeState(raw);
                if (!cancelled && versionRef.current === version && decoded) {
                    setHydrations(bump);
                    dispatch({type: 'HYDRATE', state: decoded});
                }
            })();
        };
        window.addEventListener('popstate', onNavigate);
        window.addEventListener('hashchange', onNavigate);
        return () => {
            cancelled = true;
            window.removeEventListener('popstate', onNavigate);
            window.removeEventListener('hashchange', onNavigate);
        };
    }, []);

    useEffect(() => {
        if (!ready) return;
        // Skip the initial write unless a valid state was hydrated or the user
        // has taken over: an empty URL must stay empty and a foreign/corrupt
        // fragment (anchors, links from other apps or versions) must not be
        // clobbered. All writes after user interaction behave as before.
        if (!wroteOnceRef.current && !hadInitialStateRef.current && !userActedRef.current) {
            wroteOnceRef.current = true;
            return;
        }
        wroteOnceRef.current = true;
        const scheduledUrl = window.location.href;
        let cancelled = false;
        const handle = window.setTimeout(() => {
            void (async () => {
                const encoded = await encodeQuietly(state);
                if (!encoded) return;
                if (cancelled || window.location.href !== scheduledUrl) return;
                writeSession(encoded);
            })();
        }, DEBOUNCE_MS);
        return () => {
            cancelled = true;
            window.clearTimeout(handle);
        };
    }, [state, ready]);

    return [state, dispatchUser, ready, hydrations];
}
