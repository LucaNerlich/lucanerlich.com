// Splitter domain module.
// Owns every state transition and the invariants behind them, so the React
// reducer is a thin adapter and the rules are testable through one interface.

import type {Action, AppState, Expense, ExpenseInput} from './types';
import {MAX_CENTS, MAX_EXPENSES, MAX_PEOPLE, equalSplit, newId} from './types';
import {validateSplit} from './split';

/**
 * Every expense the given person paid or participates in. Removing a person
 * deletes the ones they paid or are the sole participant of, and re-splits
 * the ones they only joined, so a "what will this change?" preview must warn
 * about this whole set, not just the paid ones.
 */
export const expensesAffectedByRemoval = (state: AppState, personId: string): Expense[] =>
    state.expenses.filter(e => e.paidBy === personId || e.participants.includes(personId));

/**
 * Every expense REMOVE_PERSON deletes: the ones the person paid, plus the
 * ones where they are the only participant (the participant list empties).
 */
export const expensesDeletedByRemoval = (state: AppState, personId: string): Expense[] =>
    state.expenses.filter(e => e.paidBy === personId || e.participants.every(pid => pid === personId));

const normalizeExpenseInput = (
    state: AppState,
    input: ExpenseInput,
): ExpenseInput | null => {
    if (input.cents <= 0 || input.cents > MAX_CENTS || !Number.isSafeInteger(input.cents)) return null;
    if (!state.people.some(p => p.id === input.paidBy)) return null;

    const known = new Set(state.people.map(p => p.id));
    const participants = [...new Set(input.participants)].filter(id => known.has(id));
    if (participants.length === 0) return null;

    const split = input.split.mode === 'equal' ? equalSplit() : input.split;
    if (validateSplit(split, participants, input.cents)) return null;

    return {
        description: input.description.trim(),
        cents: input.cents,
        paidBy: input.paidBy,
        participants,
        split,
    };
};

const stripPersonFromExpenses = (expenses: Expense[], personId: string): Expense[] =>
    expenses
        .filter(e => e.paidBy !== personId)
        .map(e => {
            const participants = e.participants.filter(id => id !== personId);
            if (participants.length === 0) return null;
            if (e.split.mode === 'equal') {
                return {...e, participants};
            }
            if (e.split.mode === 'shares') {
                const weights = {...e.split.weights};
                delete weights[personId];
                const next = {...e, participants, split: {mode: 'shares' as const, weights}};
                return validateSplit(next.split, participants, next.cents) ? null : next;
            }
            if (e.split.mode === 'percent') {
                // A zero share can simply go; a non-zero one breaks the total,
                // and an invalid kept split falls back like any other change.
                const percents = {...e.split.percents};
                if ((Object.hasOwn(percents, personId) ? percents[personId] : 0) === 0) {
                    delete percents[personId];
                    const next = {...e, participants, split: {mode: 'percent' as const, percents}};
                    return validateSplit(next.split, participants, next.cents)
                        ? {...e, participants, split: equalSplit()}
                        : next;
                }
                return {...e, participants, split: equalSplit()};
            }
            // Same for exact amounts: a zero entry leaves the rest summing to the total.
            const amounts = {...e.split.amounts};
            if ((Object.hasOwn(amounts, personId) ? amounts[personId] : 0) === 0) {
                delete amounts[personId];
                const next = {...e, participants, split: {mode: 'exact' as const, amounts}};
                return validateSplit(next.split, participants, next.cents)
                    ? {...e, participants, split: equalSplit()}
                    : next;
            }
            return {...e, participants, split: equalSplit()};
        })
        .filter((e): e is Expense => e !== null);

// A paid mark is keyed by from|to|cents, so it cannot outlive the obligations
// it settled: any expense or people edit clears them (fail closed).
const withoutPaidMarks = (next: AppState): AppState => ({...next, paidTransferKeys: []});

/**
 * Applies a domain action to the current state and returns the next state.
 */
export const applyAction = (state: AppState, action: Action): AppState => {
    switch (action.type) {
        case 'HYDRATE':
            return action.state;
        case 'ADD_PERSON': {
            if (state.people.length >= MAX_PEOPLE) return state;
            const name = action.name.trim();
            if (!name) return state;
            const lower = name.toLocaleLowerCase();
            if (state.people.some(p => p.name.toLocaleLowerCase() === lower)) return state;
            return {...state, people: [...state.people, {id: newId(), name}]};
        }
        case 'REMOVE_PERSON': {
            return withoutPaidMarks({
                ...state,
                people: state.people.filter(p => p.id !== action.id),
                expenses: stripPersonFromExpenses(state.expenses, action.id),
            });
        }
        case 'RENAME_PERSON': {
            const name = action.name.trim();
            if (!name) return state;
            const lower = name.toLocaleLowerCase();
            if (
                state.people.some(
                    p => p.id !== action.id && p.name.toLocaleLowerCase() === lower,
                )
            ) {
                return state;
            }
            return {
                ...state,
                people: state.people.map(p => (p.id === action.id ? {...p, name} : p)),
            };
        }
        case 'ADD_EXPENSE': {
            if (state.expenses.length >= MAX_EXPENSES) return state;
            const normalized = normalizeExpenseInput(state, action.expense);
            if (!normalized) return state;
            return withoutPaidMarks({
                ...state,
                expenses: [...state.expenses, {id: newId(), ...normalized}],
            });
        }
        case 'UPDATE_EXPENSE': {
            const normalized = normalizeExpenseInput(state, action.expense);
            if (!normalized) return state;
            return withoutPaidMarks({
                ...state,
                expenses: state.expenses.map(e =>
                    e.id === action.id ? {id: e.id, ...normalized} : e,
                ),
            });
        }
        case 'REMOVE_EXPENSE':
            return withoutPaidMarks({
                ...state,
                expenses: state.expenses.filter(e => e.id !== action.id),
            });
        case 'DUPLICATE_EXPENSE': {
            if (state.expenses.length >= MAX_EXPENSES) return state;
            const source = state.expenses.find(e => e.id === action.id);
            if (!source) return state;
            const copy: Expense = {
                ...source,
                id: newId(),
                split:
                    source.split.mode === 'equal'
                        ? equalSplit()
                        : source.split.mode === 'shares'
                          ? {mode: 'shares', weights: {...source.split.weights}}
                          : source.split.mode === 'percent'
                            ? {mode: 'percent', percents: {...source.split.percents}}
                            : {mode: 'exact', amounts: {...source.split.amounts}},
                participants: [...source.participants],
            };
            return withoutPaidMarks({...state, expenses: [...state.expenses, copy]});
        }
        case 'SET_CURRENCY':
            return state.currency === action.currency
                ? state
                : {...state, currency: action.currency, paidTransferKeys: []};
        case 'TOGGLE_TRANSFER_PAID': {
            const has = state.paidTransferKeys.includes(action.key);
            return {
                ...state,
                paidTransferKeys: has
                    ? state.paidTransferKeys.filter(k => k !== action.key)
                    : [...state.paidTransferKeys, action.key],
            };
        }
        default:
            return state;
    }
};
