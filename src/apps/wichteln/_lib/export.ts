import {triggerDownload as downloadBlob} from '../../../lib/download'
import {createMessages, type Locale, type Messages} from './messages'
import type {Assignment, Participant} from './types'

function escapeMarkdown(value: string): string {
    return value
        .replace(/\r?\n/g, ' ')
        .replace(/[\\`*_{}[\]()#+\-!<>~|]/g, '\\$&')
}

function profileInfo(t: Messages['t'], receiver: Participant): string {
    return receiver.profileUrl
        ? t('exportProfile', {url: escapeMarkdown(receiver.profileUrl)})
        : ''
}

function formatDate(locale: Locale): string {
    return new Date().toLocaleDateString(locale === 'de' ? 'de-DE' : 'en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    })
}

export function generateMarkdown(
    participants: Participant[],
    assignments: Assignment[],
    locale: Locale = 'en',
): string {
    const {t} = createMessages(locale)
    const participantMap = new Map(participants.map((p) => [p.id, p]))

    const lines = [
        `# ${t('exportResultsTitle')}`,
        '',
        t('exportCreatedOn', {date: formatDate(locale)}),
        '',
        `## ${t('assignmentsHeading')}`,
        '',
    ]

    for (const assignment of assignments) {
        const giver = participantMap.get(assignment.giverId)
        const receiver = participantMap.get(assignment.receiverId)
        if (giver && receiver) {
            lines.push(
                `- **${escapeMarkdown(giver.name)}** → **${escapeMarkdown(receiver.name)}**${profileInfo(t, receiver)}`,
            )
        }
    }

    lines.push('')
    return lines.join('\n')
}

function downloadMarkdownFile(markdown: string, filename: string): void {
    const blob = new Blob([markdown], {type: 'text/markdown;charset=utf-8'})
    downloadBlob(blob, filename)
}

export function downloadMarkdown(
    participants: Participant[],
    assignments: Assignment[],
    locale: Locale = 'en',
): void {
    const markdown = generateMarkdown(participants, assignments, locale)
    downloadMarkdownFile(markdown, `wichteln-${new Date().toISOString().slice(0, 10)}.md`)
}

/**
 * Generate a Markdown document containing ONLY the given giver's own
 * assignment - safe to send to that participant without revealing the
 * complete pairing list.
 */
export function generateMarkdownForGiver(
    participants: Participant[],
    assignments: Assignment[],
    giverId: string,
    locale: Locale = 'en',
): string {
    const {t} = createMessages(locale)
    const participantMap = new Map(participants.map((p) => [p.id, p]))
    const assignment = assignments.find((a) => a.giverId === giverId)
    const giver = participantMap.get(giverId)
    const receiver = assignment ? participantMap.get(assignment.receiverId) : undefined
    if (!giver || !receiver) return ''

    const lines = [
        `# ${t('exportGiftTitle')}`,
        '',
        t('exportGreeting', {name: escapeMarkdown(giver.name)}),
        '',
        t('exportBuyingFor'),
        '',
        `- **${escapeMarkdown(receiver.name)}**${profileInfo(t, receiver)}`,
        '',
        t('exportSecret'),
        '',
    ]
    return lines.join('\n')
}

/**
 * Download a per-participant Markdown file containing only the giver's own
 * assignment.
 */
export function downloadMarkdownForGiver(
    participants: Participant[],
    assignments: Assignment[],
    giverId: string,
    locale: Locale = 'en',
): void {
    const markdown = generateMarkdownForGiver(participants, assignments, giverId, locale)
    const giver = participants.find((p) => p.id === giverId)
    const safeName = (giver?.name ?? 'teilnehmer')
        .replace(/[^\p{L}\p{N}-]+/gu, '-')
        .replace(/^-|-$/g, '')
    downloadMarkdownFile(
        markdown,
        `wichteln-${safeName || 'teilnehmer'}-${new Date().toISOString().slice(0, 10)}.md`,
    )
}
