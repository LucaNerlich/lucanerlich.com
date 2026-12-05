import type {Assignment, Participant} from './types'

/**
 * Normalize one persisted participant record. Older app versions stored
 * `steamProfileUrl` instead of `profileUrl` and may lack participant IDs;
 * both are migrated here. Returns `null` for malformed records.
 */
function normalizeParticipant(value: unknown): Participant | null {
    if (typeof value !== 'object' || value === null) return null
    const record = value as Record<string, unknown>

    const {name, id, profileUrl, steamProfileUrl} = record
    if (typeof name !== 'string' || name.trim() === '') return null
    if (id !== undefined && (typeof id !== 'string' || id === '')) return null

    const rawProfileUrl = profileUrl ?? steamProfileUrl
    if (rawProfileUrl !== undefined && typeof rawProfileUrl !== 'string') return null

    return {
        id: typeof id === 'string' ? id : crypto.randomUUID(),
        name,
        profileUrl: typeof rawProfileUrl === 'string' ? rawProfileUrl : '',
    }
}

/**
 * Validate persisted Wichteln state before hydrating it into the UI.
 *
 * Returns the normalized participants and assignments, or `null` when the
 * payload contains null/malformed participants, duplicate IDs, or assignments
 * referencing unknown participants - only fully consistent state hydrates.
 */
export function parseWichtelnStorage(value: unknown): {
    participants: Participant[]
    assignments: Assignment[]
} | null {
    if (typeof value !== 'object' || value === null) return null
    const record = value as Record<string, unknown>
    if (!Array.isArray(record.participants) || !Array.isArray(record.assignments)) {
        return null
    }

    const participants: Participant[] = []
    const participantIds = new Set<string>()
    for (const rawParticipant of record.participants) {
        const participant = normalizeParticipant(rawParticipant)
        if (!participant || participantIds.has(participant.id)) return null
        participantIds.add(participant.id)
        participants.push(participant)
    }

    const assignments: Assignment[] = []
    const giverIds = new Set<string>()
    const receiverIds = new Set<string>()
    for (const rawAssignment of record.assignments) {
        if (typeof rawAssignment !== 'object' || rawAssignment === null) return null
        const {giverId, receiverId} = rawAssignment as Record<string, unknown>
        if (typeof giverId !== 'string' || typeof receiverId !== 'string') return null
        if (!participantIds.has(giverId) || !participantIds.has(receiverId)) return null
        // `shuffleAndAssign` produces a derangement in which every participant
        // gives once and receives once, so a self-gift or a repeated giver or
        // receiver means the payload is corrupt.
        if (giverId === receiverId) return null
        if (giverIds.has(giverId) || receiverIds.has(receiverId)) return null
        giverIds.add(giverId)
        receiverIds.add(receiverId)
        assignments.push({giverId, receiverId})
    }

    // A draw is all-or-nothing: the pre-draw state has none, a completed draw
    // assigns every participant. Anything in between is corrupt.
    if (assignments.length !== 0 && assignments.length !== participants.length) {
        return null
    }

    return {participants, assignments}
}
