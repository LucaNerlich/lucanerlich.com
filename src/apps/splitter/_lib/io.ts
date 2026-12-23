import type {AppState, Currency, Expense} from './types';
import {decodeState, encodeState} from './urlState';
import {formatMoney, formatSignedMoney} from './money';
import {indexPeople, nameFrom} from './people';
import type {Transfer} from './settlement';
import {summarize} from './settlement';
import {validateSplit} from './split';
import {isCurrency, isWireSafePersonId, transferKey} from './types';
import type {Messages} from './messages';

// Normalization drops anything it cannot resolve, so a file must be valid
// before it is encoded: otherwise a restore reports success after losing rows
// or silently rewriting a split. Leniency stays in decodeState for shared links.
const isRestorable = (state: {
    currency: Currency;
    people: AppState['people'];
    expenses: Expense[];
    paidTransferKeys: string[];
}): boolean => {
    if (
        !Array.isArray(state.people) ||
        !Array.isArray(state.expenses) ||
        !Array.isArray(state.paidTransferKeys)
    ) {
        return false;
    }
    if (
        !state.people.every(
            p =>
                p &&
                typeof p === 'object' &&
                typeof p.id === 'string' &&
                isWireSafePersonId(p.id) &&
                typeof p.name === 'string',
        )
    ) {
        return false;
    }
    const ids = new Set(state.people.map(p => p.id));
    if (ids.size !== state.people.length) return false;
    // A duplicate expense id makes the reducer edit and delete both rows at once.
    // Compare the normalized form: the wire format stringifies ids, so `5` and
    // `'5'` would import as the same row.
    if (new Set(state.expenses.map(e => String(e.id))).size !== state.expenses.length) {
        return false;
    }
    if (!isCurrency(state.currency)) return false;
    const validExpense = (e: Expense): boolean =>
        e &&
        typeof e === 'object' &&
        Number.isSafeInteger(e.cents)
        && e.cents > 0
        && typeof e.description === 'string'
        && typeof e.paidBy === 'string'
        && Array.isArray(e.participants)
        && e.participants.length > 0
        && new Set(e.participants).size === e.participants.length
        && e.participants.every(id => typeof id === 'string' && ids.has(id))
        && !!e.split &&
        typeof e.split === 'object'
        && !validateSplit(e.split, e.participants, e.cents);
    const validKey = (key: string): boolean => {
        if (typeof key !== 'string') return false;
        const parts = key.split('|');
        if (parts.length !== 3) return false;
        const [from, to, centsRaw] = parts;
        const cents = Number(centsRaw);
        return ids.has(from)
            && ids.has(to)
            && Number.isSafeInteger(cents)
            && cents > 0
            && key === transferKey(from, to, cents);
    };
    return state.expenses.every(validExpense) && state.paidTransferKeys.every(validKey);
};

export const exportJson = async (state: AppState): Promise<string> =>
    JSON.stringify(
        {
            format: 'lucanerlich.splitter',
            version: 2,
            state,
        },
        null,
        2,
    );

// One contract for every accepted file shape: validate, normalize through the
// codec, then reject if normalization still dropped a row.
const restore = async (source: AppState): Promise<AppState | null> => {
    if (!isRestorable(source)) return null;
    const decoded = await decodeState(await encodeState(source));
    return decoded
        && decoded.people.length === source.people.length
        && decoded.expenses.length === source.expenses.length
        ? decoded
        : null;
};

export const importJson = async (raw: string): Promise<AppState | null> => {
    try {
        const data = JSON.parse(raw) as {
            state?: AppState;
            people?: AppState['people'];
            expenses?: AppState['expenses'];
            currency?: Currency;
            paidTransferKeys?: string[];
        };
        if ('state' in data) {
            if (!data.state || !Array.isArray(data.state.people) || !Array.isArray(data.state.expenses)) {
                return null;
            }
            return await restore({
                ...data.state,
                v: 2 as const,
                paidTransferKeys: data.state.paidTransferKeys ?? [],
            });
        }
        if (Array.isArray(data.people) && Array.isArray(data.expenses)) {
            return await restore({
                v: 2 as const,
                currency: data.currency ?? ('EUR' as const),
                people: data.people,
                expenses: data.expenses,
                paidTransferKeys: data.paidTransferKeys ?? [],
            });
        }
        return null;
    } catch {
        return null;
    }
};

export const exportCsv = (state: AppState): string => {
    const names = indexPeople(state.people);
    const header = ['description', 'amount', 'currency', 'paid_by', 'participants', 'split_mode'];
    const rows = state.expenses.map(e => {
        const participants = e.participants.map(id => nameFrom(names, id)).join(';');
        const amount = (e.cents / 100).toFixed(2);
        return [
            csvEscape(e.description),
            amount,
            state.currency,
            csvEscape(nameFrom(names, e.paidBy)),
            csvEscape(participants),
            e.split.mode,
        ].join(',');
    });
    // Excel on Windows reads a BOM-less UTF-8 CSV with the ANSI codepage.
    return '\uFEFF' + [header.join(','), ...rows].join('\n') + '\n';
};

const csvEscape = (value: string): string => {
    const literal = /^[=+@\-\t\r\n]/.test(value) ? `'${value}` : value;
    return `"${literal.replace(/"/g, '""')}"`;
};

const transferLine = (
    state: AppState,
    names: ReturnType<typeof indexPeople>,
    transfer: Transfer,
    currency: Currency,
    messages: Messages,
): string => {
    const line = `${nameFrom(names, transfer.from)} → ${nameFrom(names, transfer.to)}: ${formatMoney(transfer.cents, currency)}`;
    return state.paidTransferKeys.includes(transferKey(transfer.from, transfer.to, transfer.cents))
        ? `${line} ${messages.t('paidSuffix')}`
        : line;
};

export const transfersAsText = (
    state: AppState,
    transfers: Transfer[],
    currency: Currency,
    messages: Messages,
): string => {
    const names = indexPeople(state.people);
    if (transfers.length === 0) return messages.t('everyoneSettled');
    return transfers.map(t => transferLine(state, names, t, currency, messages)).join('\n');
};

export const settlementSummaryText = (state: AppState, messages: Messages): string => {
    const {totalCents, balances, transfers} = summarize(state);
    const names = indexPeople(state.people);
    const lines: string[] = [
        messages.t('settlementTitle'),
        `${messages.t('currency')}: ${state.currency}`,
        `${messages.t('totalLabel')}: ${formatMoney(totalCents, state.currency)}`,
        '',
        `${messages.t('balances')}:`,
    ];
    for (const p of state.people) {
        const net = balances.get(p.id) ?? 0;
        lines.push(`- ${p.name}: ${formatSignedMoney(net, state.currency)}`);
    }
    lines.push('', `${messages.t('transfers')}:`);
    if (transfers.length === 0) {
        lines.push(`- ${messages.t('everyoneSettled')}`);
    } else {
        for (const t of transfers) {
            lines.push(`- ${transferLine(state, names, t, state.currency, messages)}`);
        }
    }
    return lines.join('\n');
};

export const downloadText = (filename: string, text: string, mime: string): void => {
    const blob = new Blob([text], {type: mime});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    // Revoking in the same task can cancel a download the browser has not
    // started yet (Chromium 41380177, Mozilla 1282407).
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
};
