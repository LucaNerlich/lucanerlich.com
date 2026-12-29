import React, {useEffect, useRef, useState} from 'react';
import type {Currency, Expense, ExpenseInput, Person} from '../_lib/types';
import {amountPlaceholder, centsToInput, currencySymbol} from '../_lib/money';
import {buildExpenseInput, type SplitDraft} from '../_lib/expenseInput';
import type {Messages, MessageError} from '../_lib/messages';
import {formatError} from '../_lib/messages';
import SplitFields from './SplitFields';
import {draftAfterAdd, draftFromExpense, draftFromPeople, isNewSession} from '../_lib/splitDraft';
import styles from '../splitter.module.css';

type Props = {
    people: Person[];
    currency: Currency;
    lastPaidBy?: string;
    messages: Messages;
    /** When false, mutations no-op upstream — keep controls disabled. */
    ready: boolean;
    /** True once the expense cap is reached; submit is disabled with a hint. */
    limitReached?: boolean;
    /** When set, the form edits this expense instead of adding a new one. */
    expense?: Expense;
    onSubmit: (expense: ExpenseInput) => void;
    onCancel?: () => void;
};

const ExpenseForm: React.FC<Props> = ({
    people,
    currency,
    lastPaidBy,
    messages,
    ready,
    limitReached = false,
    expense,
    onSubmit,
    onCancel,
}) => {
    const editing = expense !== undefined;
    const [description, setDescription] = useState(expense?.description ?? '');
    const [amount, setAmount] = useState(expense ? centsToInput(expense.cents) : '');
    const [paidBy, setPaidBy] = useState<string>(expense?.paidBy ?? lastPaidBy ?? people[0]?.id ?? '');
    const [draft, setDraft] = useState<SplitDraft>(() =>
        expense ? draftFromExpense(people, expense) : draftFromPeople(people),
    );
    const [error, setError] = useState<MessageError | null>(null);
    const descriptionRef = useRef<HTMLInputElement>(null);
    // Until the user edits the split, every people change re-seeds all of them:
    // the first draft is built before hydration, and people arrive one at a time.
    // An edited expense keeps its in-progress values for the people that remain.
    const touched = useRef(editing);
    const previousPeople = useRef<Person[]>([]);

    useEffect(() => {
        if (!people.some(p => p.id === paidBy)) {
            setPaidBy(lastPaidBy && people.some(p => p.id === lastPaidBy)
                ? lastPaidBy
                : people[0]?.id ?? '');
        }
    }, [people, paidBy, lastPaidBy]);

    useEffect(() => {
        const fresh = isNewSession(previousPeople.current, people);
        if (fresh && !editing) touched.current = false;
        previousPeople.current = people;
        setDraft(prev =>
            touched.current ? draftFromPeople(people, prev) : draftFromPeople(people),
        );
    }, [people, editing]);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!ready || limitReached) return;
        setError(null);
        const {input, error: inputError} = buildExpenseInput(
            draft,
            description,
            amount,
            paidBy,
            currency,
        );
        if (!input) {
            setError(inputError);
            return;
        }
        onSubmit(input);
        if (editing) return;
        setDescription('');
        setAmount('');
        // Keep paidBy + split draft for "same as last" speed.
        setDraft(draftAfterAdd);
        descriptionRef.current?.focus();
    };

    const disabled = !ready || people.length === 0;

    return (
        <form onSubmit={submit} className={editing ? styles.expenseEditor : styles.expenseForm}>
            <div className={styles.expenseFormGrid}>
                <label className={styles.fieldLabel}>
                    <span>
                        {messages.t('description')}
                        {!editing && (
                            <>
                                {' '}
                                <span className={styles.optional}>{messages.t('optional')}</span>
                            </>
                        )}
                    </span>
                    <input
                        ref={descriptionRef}
                        type="text"
                        value={description}
                        onChange={e => setDescription(e.target.value)}
                        placeholder={editing ? undefined : messages.t('descriptionPlaceholder')}
                        disabled={disabled}
                        className={styles.input}
                    />
                </label>
                <label className={styles.fieldLabel}>
                    <span>{messages.t('amount')} ({currencySymbol(currency)})</span>
                    <input
                        type="text"
                        value={amount}
                        onChange={e => setAmount(e.target.value)}
                        inputMode="decimal"
                        autoComplete={editing ? undefined : 'off'}
                        placeholder={editing ? undefined : amountPlaceholder(currency)}
                        disabled={disabled}
                        className={styles.input}
                    />
                </label>
                <label className={styles.fieldLabel}>
                    <span>{messages.t('paidBy')}</span>
                    <select
                        value={paidBy}
                        onChange={e => setPaidBy(e.target.value)}
                        disabled={disabled}
                        className={styles.select}
                        onKeyDown={e => {
                            if (!editing && e.key === 'Enter') {
                                e.preventDefault();
                                e.currentTarget.form?.requestSubmit();
                            }
                        }}
                    >
                        {people.length === 0 ? (
                            <option value="">{messages.t('noPeopleOption')}</option>
                        ) : (
                            people.map(p => (
                                <option key={p.id} value={p.id}>
                                    {p.name}
                                </option>
                            ))
                        )}
                    </select>
                </label>
            </div>

            {!disabled && (
                <SplitFields
                    people={people}
                    paidBy={paidBy}
                    currency={currency}
                    draft={draft}
                    onChange={next => {
                        touched.current = true;
                        setDraft(next);
                    }}
                    messages={messages}
                />
            )}

            {error && <p className={styles.error} role="alert">{formatError(messages, error)}</p>}
            {editing ? (
                <div className={styles.headerActions}>
                    <button type="submit" className={styles.primaryButton}>
                        {messages.t('save')}
                    </button>
                    <button type="button" className={styles.secondaryButton} onClick={onCancel}>
                        {messages.t('cancel')}
                    </button>
                </div>
            ) : (
                <div>
                    <button
                        type="submit"
                        className={styles.primaryButton}
                        disabled={disabled || limitReached}
                    >
                        {messages.t('addExpense')}
                    </button>
                    {people.length === 0 && (
                        <span className={styles.mutedInline}>{messages.t('addPersonFirst')}</span>
                    )}
                    {people.length > 0 && limitReached && (
                        <span className={styles.mutedInline}>{messages.t('expensesLimitReached')}</span>
                    )}
                </div>
            )}
        </form>
    );
};

export default ExpenseForm;
