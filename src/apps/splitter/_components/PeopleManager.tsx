import React, {useEffect, useRef, useState} from 'react';
import type {Person} from '../_lib/types';
import type {Messages} from '../_lib/messages';
import styles from '../splitter.module.css';

type Props = {
    people: Person[];
    messages: Messages;
    /** When false, mutations no-op upstream — keep controls disabled. */
    ready: boolean;
    /** True once the people cap is reached; add is disabled with a hint. */
    limitReached: boolean;
    onAdd: (name: string) => void;
    onRemove: (id: string) => boolean;
    onRename: (id: string, name: string) => void;
};

const PeopleManager: React.FC<Props> = ({
    people,
    messages,
    ready,
    limitReached,
    onAdd,
    onRemove,
    onRename,
}) => {
    const [name, setName] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editName, setEditName] = useState('');
    const renameCancelled = useRef(false);
    // The chip button is replaced by the rename input, so the opener is a new
    // element after every close; keep the mounted ones and focus after render.
    const openerRefs = useRef(new Map<string, HTMLButtonElement>());
    const nameInputRef = useRef<HTMLInputElement>(null);
    const [refocusId, setRefocusId] = useState<string | null>(null);

    useEffect(() => {
        if (!refocusId) return;
        const target = openerRefs.current.get(refocusId);
        // A neighbour mid-rename has no mounted button; fall back rather than
        // dropping focus to <body>.
        if (target?.isConnected) target.focus();
        else nameInputRef.current?.focus();
        setRefocusId(null);
    }, [refocusId]);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!ready || limitReached) return;
        const trimmed = name.trim();
        if (!trimmed) return;
        const lower = trimmed.toLocaleLowerCase();
        if (people.some(p => p.name.toLocaleLowerCase() === lower)) {
            setError(messages.t('alreadyInList', {name: trimmed}));
            return;
        }
        setError(null);
        onAdd(trimmed);
        setName('');
    };

    // The remove button unmounts, so hand focus to a neighbour (or the add
    // field when the list empties) instead of dropping it to <body>.
    const removePerson = (p: Person) => {
        if (!ready) return;
        const index = people.findIndex(person => person.id === p.id);
        const neighbour = people[index + 1] ?? people[index - 1];
        if (!onRemove(p.id)) return;
        // The conflict the add field reported may be the person just removed.
        // Clear unconditionally: a still-open rename re-sets its error on the
        // next Enter/blur if the duplicate is still there.
        setError(null);
        if (neighbour) setRefocusId(neighbour.id);
        else nameInputRef.current?.focus();
    };

    const startRename = (p: Person) => {
        if (!ready) return;
        renameCancelled.current = false;
        setEditingId(p.id);
        setEditName(p.name);
        setError(null);
    };

    // refocus is false for the blur path: the user moved focus somewhere
    // deliberate, so only Enter/Escape hand it back to the chip.
    const commitRename = (refocus = false) => {
        if (!ready || !editingId) return;
        // Every path that closes the editor clears the shared error; the
        // duplicate branch below re-sets it in the same event.
        setError(null);
        const trimmed = editName.trim();
        if (!trimmed) {
            if (refocus) setRefocusId(editingId);
            setEditingId(null);
            return;
        }
        const lower = trimmed.toLocaleLowerCase();
        if (
            people.some(
                p => p.id !== editingId && p.name.toLocaleLowerCase() === lower,
            )
        ) {
            setError(messages.t('alreadyInList', {name: trimmed}));
            return;
        }
        onRename(editingId, trimmed);
        if (refocus) setRefocusId(editingId);
        setEditingId(null);
    };

    return (
        <>
            <form onSubmit={submit} className={styles.tagInputWrap}>
                {people.map(p =>
                    editingId === p.id ? (
                        <span key={p.id} className={styles.chipEdit}>
                            <input
                                className={styles.tagInput}
                                value={editName}
                                autoFocus
                                disabled={!ready}
                                aria-label={messages.t('renamePerson', {name: p.name})}
                                aria-invalid={error ? true : undefined}
                                onChange={e => {
                                    setEditName(e.target.value);
                                    setError(null);
                                }}
                                onBlur={() => {
                                    if (renameCancelled.current) {
                                        renameCancelled.current = false;
                                        return;
                                    }
                                    commitRename();
                                }}
                                onKeyDown={e => {
                                    if (e.key === 'Enter') {
                                        e.preventDefault();
                                        commitRename(true);
                                    }
                                    if (e.key === 'Escape') {
                                        renameCancelled.current = true;
                                        setRefocusId(editingId);
                                        setEditingId(null);
                                        setError(null);
                                    }
                                }}
                            />
                        </span>
                    ) : (
                        <span key={p.id} className={styles.chip}>
                            <button
                                type="button"
                                className={styles.chipName}
                                ref={el => {
                                    if (el) openerRefs.current.set(p.id, el);
                                }}
                                onClick={() => startRename(p)}
                                disabled={!ready}
                                title={messages.t('rename')}
                            >
                                {p.name}
                            </button>
                            <button
                                type="button"
                                className={styles.chipRemove}
                                onClick={() => removePerson(p)}
                                disabled={!ready}
                                aria-label={messages.t('removePerson', {name: p.name})}
                                title={messages.t('removePerson', {name: p.name})}
                            >
                                ×
                            </button>
                        </span>
                    ),
                )}
                <input
                    ref={nameInputRef}
                    type="text"
                    value={name}
                    placeholder={people.length === 0 ? messages.t('addFirstPersonPlaceholder') : messages.t('addAnotherPlaceholder')}
                    onChange={e => {
                        setName(e.target.value);
                        if (error && !editingId) setError(null);
                    }}
                    disabled={!ready}
                    className={styles.tagInput}
                    aria-label={messages.t('personName')}
                    aria-invalid={error && !editingId ? true : undefined}
                />
                <button
                    type="submit"
                    className={styles.primaryButton}
                    disabled={!ready || limitReached}
                >
                    {messages.t('add')}
                </button>
            </form>
            {limitReached && (
                <p className={styles.mutedInline}>{messages.t('peopleLimitReached')}</p>
            )}
            {error && (
                <p className={styles.error} role="alert">
                    {error}
                </p>
            )}
        </>
    );
};

export default PeopleManager;
