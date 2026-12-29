// The hydrate generation is what remounts the local-stateful components when
// a session is replaced with one that reuses the same ids (demo reload,
// popstate). This is the only DOM test in the suite: React needs a document,
// so it installs happy-dom's globals before importing react-dom.
import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {Window} from 'happy-dom';
import type {Action, AppState, Currency} from './types';

const window = new Window({url: 'https://example.com/apps/splitter/'});
const globals = globalThis as unknown as Record<string, unknown>;
globals.window = window;
globals.document = window.document;
Object.defineProperty(globalThis, 'navigator', {value: window.navigator, configurable: true});
globals.HTMLElement = window.HTMLElement;
globals.Node = window.Node;
globals.Event = window.Event;
globals.IS_REACT_ACT_ENVIRONMENT = true;

const {act, createElement, useState} = await import('react');
const {createRoot} = await import('react-dom/client');
const {useUrlState} = await import('./useUrlState');
const {encodeState} = await import('./urlState');
const {emptyState} = await import('./types');

type Api = {dispatch: (action: Action) => void; ready: boolean; hydrations: number};

let mounts = 0;
let api: Api | null = null;

const Child = () => {
    const [mount] = useState(() => ++mounts);
    return createElement('span', {'data-mount': mount}, String(mount));
};

const Harness = () => {
    const [, dispatch, ready, hydrations] = useUrlState();
    api = {dispatch, ready, hydrations};
    return createElement('div', null, createElement(Child, {key: hydrations}));
};

describe('useUrlState hydrate generation', () => {
    it('remounts keyed children for two hydrates with identical ids', async () => {
        const container = window.document.createElement('div');
        window.document.body.appendChild(container);
        const root = createRoot(container);
        await act(async () => {
            root.render(createElement(Harness));
        });
        await act(async () => {
            await new Promise(resolve => setTimeout(resolve, 10));
        });
        assert.equal(api?.ready, true, 'mount hydrate finished');

        const before = mounts;
        await act(async () => {
            api?.dispatch({type: 'HYDRATE', state: emptyState()});
        });
        assert.equal(api?.hydrations, 1);
        await act(async () => {
            api?.dispatch({type: 'HYDRATE', state: emptyState()});
        });
        assert.equal(api?.hydrations, 2);
        assert.equal(mounts, before + 2, 'the keyed child remounted for each hydrate');

        await act(async () => {
            root.unmount();
        });
        window.close();
    });
});

describe('useUrlState async hydrate versioning', () => {
    function deferred(): {promise: Promise<void>; resolve: () => void} {
        let resolve!: () => void;
        const promise = new Promise<void>((r) => {
            resolve = r;
        });
        return {promise, resolve};
    }

    it('discards stale mount and navigation decodes superseded by navigation or user edits', async () => {
        const window2 = new Window({url: 'https://example.com/apps/splitter/'});
        const g = globalThis as unknown as Record<string, unknown>;
        g.window = window2;
        g.document = window2.document;
        Object.defineProperty(globalThis, 'navigator', {value: window2.navigator, configurable: true});

        const payload = (currency: Currency) => encodeState({...emptyState(), currency});
        const [a, b, c] = [await payload('USD'), await payload('GBP'), await payload('CHF')];
        const show = (encoded: string) =>
            window2.history.replaceState(null, '', `/apps/splitter/?s=${encoded}`);

        // Hold each decode's decompression open until the test releases it.
        const gates: Promise<void>[] = [];
        const hold = () => {
            const gate = deferred();
            gates.push(gate.promise);
            return gate;
        };
        const Decompression = globalThis.DecompressionStream;
        globals.DecompressionStream = class {
            readable: ReadableStream;
            writable: WritableStream;
            constructor(format: CompressionFormat) {
                const gate = gates.shift() ?? Promise.resolve();
                const inner = new Decompression(format);
                this.writable = inner.writable;
                this.readable = inner.readable.pipeThrough(new TransformStream({
                    async flush() {
                        await gate;
                    },
                }));
            }
        };
        const release = async (gate: {resolve: () => void}) => {
            await act(async () => {
                gate.resolve();
                await new Promise((resolve) => setTimeout(resolve, 30));
            });
        };

        let api2: {dispatch: (action: Action) => void; ready: boolean; state: AppState; hydrations: number} | null = null;

        const Harness2 = () => {
            const [state, dispatch, ready, hydrations] = useUrlState();
            api2 = {dispatch, ready, state, hydrations};
            return createElement('div', null, state.currency);
        };

        const container = window2.document.createElement('div');
        window2.document.body.appendChild(container);
        const root = createRoot(container);
        try {
            show(a);
            const mount = hold();
            await act(async () => {
                root.render(createElement(Harness2));
            });
            assert.equal(gates.length, 0, 'mount decode started');

            const nav = hold();
            show(b);
            await act(async () => {
                window2.dispatchEvent(new window2.Event('popstate'));
            });
            await release(nav);
            assert.equal(api2?.state.currency, 'GBP', 'newer navigation applied');

            await release(mount);
            assert.equal(api2?.state.currency, 'GBP', 'stale mount decode discarded');
            assert.equal(api2?.ready, true);
            assert.equal(api2?.hydrations, 1);

            const nav2 = hold();
            show(c);
            await act(async () => {
                window2.dispatchEvent(new window2.Event('popstate'));
            });
            await act(async () => {
                api2?.dispatch({type: 'SET_CURRENCY', currency: 'PLN'});
            });
            await release(nav2);
            assert.equal(api2?.state.currency, 'PLN', 'user edit wins over late navigation decode');
            assert.equal(api2?.hydrations, 1);
        } finally {
            await act(async () => {
                root.unmount();
            });
            globals.DecompressionStream = Decompression;
            window2.close();
        }
    });
});
