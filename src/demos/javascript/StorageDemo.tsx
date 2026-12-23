import type {ReactNode} from 'react';
import {useEffect, useId, useState} from 'react';

import DemoShell, {demoShellStyles as shell} from '../DemoShell';
import styles from './StorageDemo.module.css';

const LOCAL_KEY = 'docs-demo:local-note';
const SESSION_KEY = 'docs-demo:session-note';
const BLOCKED_STATUS = 'Storage write failed (blocked or full).';

function getStore(kind: 'local' | 'session'): Storage | null {
    try {
        return kind === 'local' ? window.localStorage : window.sessionStorage;
    } catch {
        return null;
    }
}

function readStore(store: Storage | null, key: string): string {
    try {
        return store?.getItem(key) ?? '';
    } catch {
        return '';
    }
}

export default function StorageDemo(): ReactNode {
    const ids = {
        local: useId(),
        session: useId(),
    };
    const [localNote, setLocalNote] = useState('');
    const [sessionNote, setSessionNote] = useState('');
    const [status, setStatus] = useState('Notes stay in this browser only.');

    useEffect(() => {
        const localStore = getStore('local');
        const sessionStore = getStore('session');
        setLocalNote(readStore(localStore, LOCAL_KEY));
        setSessionNote(readStore(sessionStore, SESSION_KEY));
        if (!localStore && !sessionStore) {
            setStatus(BLOCKED_STATUS);
        } else if (!localStore || !sessionStore) {
            setStatus('One storage is unavailable; the other still works.');
        }
    }, []);

    const save = (target: 'local' | 'session') => {
        const store = getStore(target);
        if (!store) {
            setStatus(BLOCKED_STATUS);
            return;
        }
        try {
            if (target === 'local') {
                store.setItem(LOCAL_KEY, localNote);
                setStatus('Saved to localStorage. Reload the page -- it should still be here.');
            } else {
                store.setItem(SESSION_KEY, sessionNote);
                setStatus('Saved to sessionStorage. Reload keeps it; a fresh tab you open with this URL starts empty.');
            }
        } catch {
            setStatus(BLOCKED_STATUS);
        }
    };

    const clearAll = () => {
        const localStore = getStore('local');
        const sessionStore = getStore('session');
        let localCleared = false;
        let sessionCleared = false;
        if (localStore) {
            try {
                localStore.removeItem(LOCAL_KEY);
                localCleared = true;
            } catch {
                // storage access failed for this store
            }
        }
        if (sessionStore) {
            try {
                sessionStore.removeItem(SESSION_KEY);
                sessionCleared = true;
            } catch {
                // storage access failed for this store
            }
        }
        if (localCleared) setLocalNote('');
        if (sessionCleared) setSessionNote('');
        if (!localCleared && !sessionCleared) {
            setStatus(BLOCKED_STATUS);
        } else if (localCleared && sessionCleared) {
            setStatus('Cleared both demo keys.');
        } else {
            setStatus('Cleared the available demo key; the other store is unavailable.');
        }
    };

    return (
        <DemoShell
            title="localStorage vs sessionStorage"
            hint="Save a note in each store, then reload, then open this URL in a fresh tab to compare persistence."
            footer={<span role="status">{status}</span>}
            controls={
                <div className={shell.buttonRow}>
                    <button type="button" className={shell.button} onClick={clearAll}>
                        Clear demo keys
                    </button>
                </div>
            }
        >
            <div className={styles.grid}>
                <div className={styles.card}>
                    <label className={styles.label} htmlFor={ids.local}>localStorage</label>
                    <textarea
                        id={ids.local}
                        className={styles.textarea}
                        rows={3}
                        value={localNote}
                        onChange={(event) => setLocalNote(event.target.value)}
                        placeholder="Survives reloads and new tabs"
                    />
                    <button
                        type="button"
                        className={`${shell.button} ${shell.buttonPrimary}`}
                        onClick={() => save('local')}
                    >
                        Save local
                    </button>
                </div>
                <div className={styles.card}>
                    <label className={styles.label} htmlFor={ids.session}>sessionStorage</label>
                    <textarea
                        id={ids.session}
                        className={styles.textarea}
                        rows={3}
                        value={sessionNote}
                        onChange={(event) => setSessionNote(event.target.value)}
                        placeholder="Survives reload"
                    />
                    <button
                        type="button"
                        className={`${shell.button} ${shell.buttonPrimary}`}
                        onClick={() => save('session')}
                    >
                        Save session
                    </button>
                </div>
            </div>
        </DemoShell>
    );
}
