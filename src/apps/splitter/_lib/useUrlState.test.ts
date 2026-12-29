import {afterEach, describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {encodeQuietly, hydrateSession, writeSession} from './useUrlState';
import {replaceEncodedUrl} from '../../../lib/payload-codec';
import {encodeState} from './urlState';
import {demoState} from './demo';
import type {AppState} from './types';

const globals = globalThis as {window?: unknown};

const fakeWindow = (href: string, stored: string | null = null) => {
    const storage = new Map<string, string>(stored ? [['splitter:v1', stored]] : []);
    const win = {
        location: {href},
        history: {replaceState: () => {}},
        localStorage: {
            getItem: (key: string) => storage.get(key) ?? null,
            setItem: (key: string, value: string) => storage.set(key, value),
        },
    };
    globals.window = win;
    return {win, storage};
};

afterEach(() => {
    delete globals.window;
});

describe('mount hydrate', () => {
    it('applies the hydrate', async () => {
        fakeWindow(`https://example.test/apps/splitter/?s=${await encodeState(demoState())}`);
        let applied = 0;
        const hydrated = await hydrateSession(
            () => {
                applied += 1;
            },
            () => false,
        );
        assert.equal(hydrated, true);
        assert.equal(applied, 1);
    });
});

describe('store writes', () => {
    it('still writes the fallback when the primary store throws', () => {
        const {storage} = fakeWindow('not a url');
        writeSession('payload');
        assert.deepEqual([...storage.values()], ['payload']);
    });

    it('drops a stale URL payload when replaceState fails', () => {
        const calls: string[] = [];
        let failNext = true;
        const win = {
            location: {href: 'https://example.test/apps/splitter/?s=stale'},
            history: {
                replaceState: (_state: unknown, _title: string, next: string) => {
                    calls.push(next);
                    if (failNext) {
                        failNext = false;
                        throw new Error('URL too long');
                    }
                },
            },
        };
        globals.window = win;
        replaceEncodedUrl('fresh');
        assert.deepEqual(calls, ['/apps/splitter/?s=fresh', '/apps/splitter/']);
    });
});

describe('store reads', () => {
    it('skips a throwing store and hydrates from the next one', async () => {
        fakeWindow('not a url', await encodeState(demoState()));
        let applied = 0;
        const hydrated = await hydrateSession(
            () => {
                applied += 1;
            },
            () => false,
        );
        assert.equal(hydrated, true);
        assert.equal(applied, 1);
    });
});

describe('encodeQuietly', () => {
    it('returns null instead of rejecting when the codec throws', async () => {
        assert.equal(await encodeQuietly({} as AppState), null);
    });

    it('passes an async codec payload through', async () => {
        const state = demoState();
        assert.equal(await encodeQuietly(state), await encodeState(state));
    });
});
