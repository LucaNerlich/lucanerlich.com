import type {AppState, Currency, Expense, Person, Split} from './types';
import {MAX_EXPENSES, MAX_PEOPLE, equalSplit, isCurrency, isWireSafePersonId, transferKey} from './types';
import {MAX_CENTS, MAX_TOTAL_CENTS} from './types';
import {validateSplit} from './split';

// Compact wire formats.
// - Decode: legacy v1/v2 JSON-in-base64url, plus compressed v3 (`z.` prefix).
// - Encode: always v3 tuple JSON, deflate-raw compressed, `z.` + base64url.
// Share links use `?s=` (see SHARE_PARAM); `#…` still loads for old links.

type WirePerson = [string, string];
type WireExpenseV1 = [string, string, number, string];
type WireSplit =
    | 'eq'
    | ['sh', [string, number][]]
    | ['pct', [string, number][]]
    | ['ex', [string, number][]];
type WireExpenseV2 = [string, string, number, string, string[], WireSplit];

type WireV1 = {
    v: 1;
    c: string;
    p: WirePerson[];
    e: WireExpenseV1[];
};

type WireV2 = {
    v: 2;
    c: string;
    p: WirePerson[];
    e: WireExpenseV2[];
    t?: string[];
};

/** Indexed split: person references are indexes into the people array. */
type WireSplitV3 =
    | 'eq'
    | ['sh', [number, number][]]
    | ['pct', [number, number][]]
    | ['ex', [number, number][]];

/**
 * v3 tuple wire (shorter JSON before compression):
 * [3, currency, people, expenses, paidTransfers]
 * Expense: [id, desc, cents, paidByIndex, participantIndexes|0, split]
 * `0` participants means everyone. Paid transfers: [fromIdx, toIdx, cents].
 */
type WireV3 = [
    3,
    string,
    WirePerson[],
    Array<[string, string, number, number, number[] | 0, WireSplitV3]>,
    Array<[number, number, number]>,
];

/** Prefix marking deflate-raw + base64url payloads. */
export const COMPRESSED_PREFIX = 'z.';

const splitFromWire = (wire: WireSplit): Split => {
    if (wire === 'eq' || wire == null) return equalSplit();
    if (!Array.isArray(wire)) return equalSplit();
    const [kind, entries] = wire;
    if (!Array.isArray(entries)) return equalSplit();
    // fromEntries defines own properties, so a `__proto__` id is kept as data
    // instead of setting the prototype.
    const toRecord = (): Record<string, number> =>
        Object.fromEntries(entries.map(([id, value]) => [String(id), Number(value)]));
    if (kind === 'sh') return {mode: 'shares', weights: toRecord()};
    if (kind === 'pct') return {mode: 'percent', percents: toRecord()};
    if (kind === 'ex') return {mode: 'exact', amounts: toRecord()};
    return equalSplit();
};

const peopleFromWire = (
    rows: WirePerson[],
): {people: Person[]; indexToId: Map<number, string>} => {
    const people: Person[] = [];
    const indexToId = new Map<number, string>();
    const seen = new Set<string>();
    rows.forEach(([id, name], index) => {
        const personId = String(id);
        indexToId.set(index, personId);
        if (seen.has(personId)) return;
        seen.add(personId);
        people.push({id: personId, name: String(name)});
    });
    return {people, indexToId};
};

// The reducer edits and deletes by id, so a repeated id from a crafted or
// legacy link would act on every row that shares it.
const dedupeExpenseIds = (expenses: Expense[]): Expense[] => {
    const seen = new Set<string>();
    return expenses.filter(expense => {
        const key = String(expense.id);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
};

const splitToWireV3 = (split: Split, indexOf: Map<string, number>): WireSplitV3 => {
    if (split.mode === 'equal') return 'eq';
    const entries = (record: Record<string, number>): [number, number][] => {
        const out: [number, number][] = [];
        for (const [id, value] of Object.entries(record)) {
            const idx = indexOf.get(id);
            if (idx !== undefined) out.push([idx, value]);
        }
        return out;
    };
    if (split.mode === 'shares') return ['sh', entries(split.weights)];
    if (split.mode === 'percent') return ['pct', entries(split.percents)];
    return ['ex', entries(split.amounts)];
};

const splitFromWireV3 = (wire: WireSplitV3, indexToId: Map<number, string>): Split => {
    if (wire === 'eq' || wire == null) return equalSplit();
    if (!Array.isArray(wire)) return equalSplit();
    const [kind, entries] = wire;
    if (!Array.isArray(entries)) return equalSplit();
    const toRecord = (): Record<string, number> => {
        // fromEntries defines own properties, so a `__proto__` id is kept as
        // data instead of setting the prototype.
        const rows: [string, number][] = [];
        for (const [idx, value] of entries) {
            const personId = indexToId.get(Number(idx));
            if (personId !== undefined) rows.push([personId, Number(value)]);
        }
        return Object.fromEntries(rows);
    };
    if (kind === 'sh') return {mode: 'shares', weights: toRecord()};
    if (kind === 'pct') return {mode: 'percent', percents: toRecord()};
    if (kind === 'ex') return {mode: 'exact', amounts: toRecord()};
    return equalSplit();
};

const toWireV3 = (state: AppState): WireV3 => {
    const indexOf = new Map(state.people.map((p, i) => [p.id, i]));
    const n = state.people.length;
    const participantWire = (participants: string[]): number[] | 0 => {
        const idxs = [...new Set(participants)]
            .map(id => indexOf.get(id))
            .filter((i): i is number => i !== undefined)
            .sort((a, b) => a - b);
        if (idxs.length === n && n > 0 && idxs.every((idx, i) => idx === i)) return 0;
        return idxs;
    };

    return [
        3,
        state.currency,
        state.people.map(p => [p.id, p.name]),
        state.expenses.map(e => [
            e.id,
            e.description,
            e.cents,
            indexOf.get(e.paidBy) ?? -1,
            participantWire(e.participants),
            splitToWireV3(e.split, indexOf),
        ]),
        state.paidTransferKeys
            .map(key => {
                const [from, to, centsRaw] = key.split('|');
                const fromIdx = indexOf.get(from);
                const toIdx = indexOf.get(to);
                const cents = Number(centsRaw);
                if (fromIdx === undefined || toIdx === undefined || !Number.isSafeInteger(cents) || cents <= 0 || cents > MAX_TOTAL_CENTS) {
                    return null;
                }
                return [fromIdx, toIdx, cents] as [number, number, number];
            })
            .filter((row): row is [number, number, number] => row !== null),
    ];
};

const fromWireV1 = (w: WireV1): AppState => {
    const {people} = peopleFromWire(w.p);
    const personIds = new Set(people.map(p => p.id));
    const allIds = people.map(p => p.id);
    const expenses = dedupeExpenseIds(w.e
        .filter(([, , cents, paidBy]) =>
            Number.isSafeInteger(cents) && cents > 0 && cents <= MAX_CENTS && personIds.has(String(paidBy)),
        )
        .map(([id, description, cents, paidBy]): Expense => ({
            id: String(id),
            description: String(description),
            cents,
            paidBy: String(paidBy),
            participants: [...allIds],
            split: equalSplit(),
        })));
    const currency: Currency = isCurrency(w.c) ? w.c : 'EUR';
    return {v: 2, currency, people, expenses, paidTransferKeys: []};
};

const fromWireV2 = (w: WireV2): AppState => {
    const {people} = peopleFromWire(w.p);
    const personIds = new Set(people.map(p => p.id));
    const expenses = dedupeExpenseIds(w.e
        .filter(row => {
            const cents = row[2];
            const paidBy = String(row[3]);
            return Number.isSafeInteger(cents) && cents > 0 && cents <= MAX_CENTS && personIds.has(paidBy);
        })
        .map((row): Expense | null => {
            const [id, description, cents, paidBy, participantsRaw, splitRaw] = row;
            const participants = (Array.isArray(participantsRaw) ? participantsRaw : [])
                .map(String)
                .filter(pid => personIds.has(pid));
            // A present-but-empty participant list is malformed, not
            // "everyone": only a non-array (absent) field keeps the legacy
            // default.
            const filteredParticipants = participants.length > 0
                ? [...new Set(participants)]
                : Array.isArray(participantsRaw)
                    ? []
                    : people.map(p => p.id);
            if (filteredParticipants.length === 0) return null;
            const split = splitFromWire(splitRaw);
            return {
                id: String(id),
                description: String(description),
                cents,
                paidBy: String(paidBy),
                participants: filteredParticipants,
                split: validateSplit(split, filteredParticipants, cents) ? equalSplit() : split,
            };
        })
        .filter((expense): expense is Expense => expense !== null));
    const currency: Currency = isCurrency(w.c) ? w.c : 'EUR';
    const paidTransferKeys = Array.isArray(w.t)
        ? w.t.map(String).filter(Boolean)
        : [];
    return {v: 2, currency, people, expenses, paidTransferKeys};
};

const fromWireV3 = (w: WireV3): AppState => {
    const {people, indexToId} = peopleFromWire(w[2] ?? []);
    const personIds = new Set(people.map(p => p.id));
    const expensesRaw = Array.isArray(w[3]) ? w[3] : [];
    const expenses = dedupeExpenseIds(expensesRaw
        .filter(row => {
            if (!Array.isArray(row)) return false;
            const cents = row[2];
            const paidBy = indexToId.get(Number(row[3]));
            return Number.isSafeInteger(cents) && cents > 0 && cents <= MAX_CENTS && paidBy !== undefined && personIds.has(paidBy);
        })
        .map((row): Expense | null => {
            const [id, description, cents, paidByIdx, participantsRaw, splitRaw] = row;
            const paidBy = indexToId.get(Number(paidByIdx))!;
            let participants: string[];
            if (participantsRaw === 0) {
                participants = people.map(p => p.id);
            } else {
                participants = (Array.isArray(participantsRaw) ? participantsRaw : [])
                    .map(idx => indexToId.get(Number(idx)))
                    .filter((pid): pid is string => pid !== undefined && personIds.has(pid));
                participants = [...new Set(participants)];
                // 0 is the only "everyone" sentinel; an explicit list that
                // resolves empty is malformed, so drop the expense.
                if (participants.length === 0) return null;
            }
            const split = splitFromWireV3(splitRaw, indexToId);
            return {
                id: String(id),
                description: String(description),
                cents,
                paidBy,
                participants,
                split: validateSplit(split, participants, cents) ? equalSplit() : split,
            };
        })
        .filter((expense): expense is Expense => expense !== null));
    const currency: Currency = isCurrency(String(w[1])) ? (w[1] as Currency) : 'EUR';
    const paidTransferKeys = (Array.isArray(w[4]) ? w[4] : [])
        .map(row => {
            if (!Array.isArray(row) || row.length < 3) return null;
            const from = indexToId.get(Number(row[0]));
            const to = indexToId.get(Number(row[1]));
            const cents = Number(row[2]);
            if (from === undefined || to === undefined || !Number.isSafeInteger(cents) || cents <= 0 || cents > MAX_TOTAL_CENTS) return null;
            return transferKey(from, to, cents);
        })
        .filter((key): key is string => !!key);
    return {v: 2, currency, people, expenses, paidTransferKeys};
};

const decodeWire = (json: string): AppState | null => {
    const wire = JSON.parse(json) as WireV1 | WireV2 | WireV3;
    if (Array.isArray(wire)) {
        if (wire[0] === 3) return fromWireV3(wire as WireV3);
        return null;
    }
    if (!wire || !Array.isArray(wire.p) || !Array.isArray(wire.e)) return null;
    if (wire.v === 1) return fromWireV1(wire);
    if (wire.v === 2) return fromWireV2(wire);
    return null;
};

// A crafted or legacy link can carry a person id the transfer-key codec cannot
// represent (empty, or containing the `|` delimiter). Rejecting the payload is
// cheaper than letting the next encode silently drop every paid mark.
const parseWire = (json: string): AppState | null => {
    const state = decodeWire(json);
    if (!state) return null;
    if (state.people.length > MAX_PEOPLE || state.expenses.length > MAX_EXPENSES) return null;
    return state.people.every(person => isWireSafePersonId(person.id)) ? state : null;
};

const toBase64Url = (bytes: Uint8Array): string => {
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const fromBase64Url = (s: string): Uint8Array => {
    const pad = s.length % 4 === 0 ? '' : '='.repeat(4 - (s.length % 4));
    const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + pad;
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
};

const deflateRaw = async (bytes: Uint8Array): Promise<Uint8Array> => {
    const stream = new Blob([bytes as BlobPart])
        .stream()
        .pipeThrough(new CompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
};

/**
 * Cap on the decompressed size of a `?s=` payload. Sessions are a few KB;
 * anything past this is corrupt or abusive, and DEFLATE can expand ~1000x,
 * so an unbounded decode would let a crafted link allocate hundreds of MB.
 */
export const MAX_INFLATED_BYTES = 8 * 1024 * 1024;

const inflateRaw = async (bytes: Uint8Array): Promise<Uint8Array | null> => {
    const stream = new Blob([bytes as BlobPart])
        .stream()
        .pipeThrough(new DecompressionStream('deflate-raw'));
    const reader = stream.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
        const {done, value} = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > MAX_INFLATED_BYTES) {
            await reader.cancel();
            return null;
        }
        chunks.push(value);
    }
    const out = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
        out.set(chunk, offset);
        offset += chunk.byteLength;
    }
    return out;
};

/** Encode session for URLs: compressed v3 (`z.` + base64url(deflate-raw(json))). */
export const encodeState = async (state: AppState): Promise<string> => {
    const json = JSON.stringify(toWireV3(state));
    const bytes = new TextEncoder().encode(json);
    try {
        return COMPRESSED_PREFIX + toBase64Url(await deflateRaw(bytes));
    } catch {
        // No CompressionStream (Safari < 16.4, Firefox < 113) or no
        // `deflate-raw` format (Chrome/Edge < 103); decodeState accepts the
        // uncompressed base64url form.
        return toBase64Url(bytes);
    }
};

/**
 * Decode session payloads:
 * - `z.…` → inflate + v3 (or unexpected JSON)
 * - bare base64url JSON → legacy v1/v2 (and uncompressed experiments)
 */
export const decodeState = async (encoded: string): Promise<AppState | null> => {
    if (!encoded) return null;
    try {
        if (encoded.startsWith(COMPRESSED_PREFIX)) {
            const compressed = fromBase64Url(encoded.slice(COMPRESSED_PREFIX.length));
            const inflated = await inflateRaw(compressed);
            if (!inflated) return null;
            return parseWire(new TextDecoder().decode(inflated));
        }
        const bytes = fromBase64Url(encoded);
        const json = new TextDecoder().decode(bytes);
        return parseWire(json);
    } catch {
        return null;
    }
};

// ------------------------------------------------------------------
// Shareable URL shape
// ------------------------------------------------------------------
// Prefer `?s=<payload>` over `#<payload>`. Chat apps (WhatsApp, etc.) often
// truncate the clickable URL at `#`, which drops hash-based sessions. Query
// params stay in the link. Legacy `#…` links still load via readEncodedFromUrl.

/** Query param that carries the encoded session payload. */
export const SHARE_PARAM = 's';

/**
 * Read an encoded session from a URL. Query `s` wins; bare hash is the
 * backward-compatible fallback for older shared links.
 */
export const readEncodedFromUrl = (url: URL): string => {
    const fromQuery = url.searchParams.get(SHARE_PARAM);
    if (fromQuery) return fromQuery;
    const hash = url.hash;
    return hash.startsWith('#') ? hash.slice(1) : hash;
};

/** Write (or clear) the session payload onto a URL using the query param. */
export const writeEncodedToUrl = (url: URL, encoded: string): URL => {
    const next = new URL(url.href);
    if (encoded) next.searchParams.set(SHARE_PARAM, encoded);
    else next.searchParams.delete(SHARE_PARAM);
    // Drop legacy hash so chat apps never see a `#` truncation point we rely on.
    next.hash = '';
    return next;
};

/** Build a WhatsApp-safe share URL for the current session. */
export const buildShareUrl = async (baseHref: string, state: AppState): Promise<string> =>
    writeEncodedToUrl(new URL(baseHref), await encodeState(state)).toString();
