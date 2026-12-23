// The hydrate generation is what remounts the local-stateful components when
// a session is replaced with one that reuses the same ids (demo reload,
// popstate). This is the only DOM test in the suite: React needs a document,
// so it installs happy-dom's globals before importing react-dom.
import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {Window} from 'happy-dom';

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

type Action = {type: 'HYDRATE'; state: number};
type Api = {dispatch: (action: Action) => void; ready: boolean; hydrations: number};

let mounts = 0;
let api: Api | null = null;

const Child = () => {
    const [mount] = useState(() => ++mounts);
    return createElement('span', {'data-mount': mount}, String(mount));
};

const Harness = () => {
    const [, dispatch, ready, hydrations] = useUrlState<number, Action>({
        reducer: (current, action) => (action.type === 'HYDRATE' ? action.state : current),
        init: () => 0,
        codec: {encode: value => String(value), decode: raw => (raw ? Number(raw) : null)},
        hydrate: decoded => ({type: 'HYDRATE', state: decoded}),
        isHydrate: action => action.type === 'HYDRATE',
        store: {read: () => '', write: () => {}},
        debounceMs: 0,
    });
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
            api?.dispatch({type: 'HYDRATE', state: 42});
        });
        assert.equal(api?.hydrations, 1);
        await act(async () => {
            api?.dispatch({type: 'HYDRATE', state: 42});
        });
        assert.equal(api?.hydrations, 2);
        assert.equal(mounts, before + 2, 'the keyed child remounted for each hydrate');

        await act(async () => {
            root.unmount();
        });
        window.close();
    });
});

type DeferredAction = {type: 'HYDRATE'; state: number} | {type: 'SET'; value: number};

describe('useUrlState async hydrate versioning', () => {
    function deferred(): {promise: Promise<number>; resolve: (value: number) => void} {
        let resolve!: (value: number) => void;
        const promise = new Promise<number>((r) => {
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

        const decoders = new Map<string, {promise: Promise<number>; resolve: (value: number) => void}>();
        let raw = 'A';
        let api2: {dispatch: (action: DeferredAction) => void; ready: boolean; state: number; hydrations: number} | null = null;

        const Harness2 = () => {
            const [state, dispatch, ready, hydrations] = useUrlState<number, DeferredAction>({
                reducer: (current, action) =>
                    action.type === 'HYDRATE' ? action.state : action.type === 'SET' ? action.value : current,
                init: () => 0,
                codec: {
                    encode: (value) => String(value),
                    decode: (value) => decoders.get(value)?.promise ?? Number(value),
                },
                hydrate: (decoded) => ({type: 'HYDRATE', state: decoded}),
                isHydrate: (action) => action.type === 'HYDRATE',
                store: {read: () => raw, write: () => {}},
                debounceMs: 0,
            });
            api2 = {dispatch, ready, state, hydrations};
            return createElement('div', null, String(state));
        };

        const container = window2.document.createElement('div');
        window2.document.body.appendChild(container);
        const root = createRoot(container);
        const mount = deferred();
        decoders.set('A', mount);
        await act(async () => {
            root.render(createElement(Harness2));
        });

        const nav = deferred();
        decoders.set('B', nav);
        raw = 'B';
        await act(async () => {
            window2.dispatchEvent(new window2.Event('popstate'));
        });
        await act(async () => {
            nav.resolve(2);
            await nav.promise;
            await new Promise((resolve) => setTimeout(resolve, 0));
        });
        assert.equal(api2?.state, 2, 'newer navigation applied');

        await act(async () => {
            mount.resolve(1);
            await mount.promise;
            await new Promise((resolve) => setTimeout(resolve, 0));
        });
        assert.equal(api2?.state, 2, 'stale mount decode discarded');
        assert.equal(api2?.ready, true);
        assert.equal(api2?.hydrations, 1);

        const nav2 = deferred();
        decoders.set('C', nav2);
        raw = 'C';
        await act(async () => {
            window2.dispatchEvent(new window2.Event('popstate'));
        });
        await act(async () => {
            api2?.dispatch({type: 'SET', value: 7});
        });
        await act(async () => {
            nav2.resolve(3);
            await nav2.promise;
            await new Promise((resolve) => setTimeout(resolve, 0));
        });
        assert.equal(api2?.state, 7, 'user edit wins over late navigation decode');
        assert.equal(api2?.hydrations, 1);

        await act(async () => {
            root.unmount();
        });
        window2.close();
    });
});
