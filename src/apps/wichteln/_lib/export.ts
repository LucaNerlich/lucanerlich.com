import type {Locale} from './messages'
import type {Assignment, Participant} from './types'

function escapeMarkdown(value: string): string {
    return value
        .replace(/\r?\n/g, ' ')
        .replace(/[\\`*_{}[\]()#+\-!]/g, '\\$&')
}

type ExportCopy = {
    resultsTitle: string
    createdOn: (date: string) => string
    assignmentsHeading: string
    profile: (url: string) => string
    giftTitle: string
    greeting: (name: string) => string
    buyingFor: string
    secret: string
    dateLocale: string
}

const copy: Record<Locale, ExportCopy> = {
    en: {
        resultsTitle: '# Wichteln results',
        createdOn: (date) => `Created on: ${date}`,
        assignmentsHeading: '## Assignments',
        profile: (url) => ` (Profile: ${url})`,
        giftTitle: '# Your Wichteln gift',
        greeting: (name) => `Hi ${name},`,
        buyingFor: 'You are buying a gift for:',
        secret: 'Please do not tell anyone!',
        dateLocale: 'en-US',
    },
    de: {
        resultsTitle: '# Wichteln Ergebnisse',
        createdOn: (date) => `Erstellt am: ${date}`,
        assignmentsHeading: '## Zuordnungen',
        profile: (url) => ` (Profil: ${url})`,
        giftTitle: '# Dein Wichtel-Geschenk',
        greeting: (name) => `Hallo ${name},`,
        buyingFor: 'Du beschenkst:',
        secret: 'Bitte niemandem verraten!',
        dateLocale: 'de-DE',
    },
}

function formatDate(locale: Locale): string {
    return new Date().toLocaleDateString(copy[locale].dateLocale, {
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
    const texts = copy[locale]
    const participantMap = new Map(participants.map((p) => [p.id, p]))

    const lines: string[] = []
    lines.push(texts.resultsTitle)
    lines.push('')
    lines.push(texts.createdOn(formatDate(locale)))
    lines.push('')
    lines.push(texts.assignmentsHeading)
    lines.push('')

    for (const assignment of assignments) {
        const giver = participantMap.get(assignment.giverId)
        const receiver = participantMap.get(assignment.receiverId)
        if (giver && receiver) {
            const profileInfo = receiver.profileUrl
                ? texts.profile(escapeMarkdown(receiver.profileUrl))
                : ''
            lines.push(
                `- **${escapeMarkdown(giver.name)}** → **${escapeMarkdown(receiver.name)}**${profileInfo}`,
            )
        }
    }

    lines.push('')
    return lines.join('\n')
}

// One owner for the Blob/anchor/revoke dance shared by both downloads; callers
// keep their own content generation and filename derivation.
function downloadMarkdownFile(markdown: string, filename: string): void {
    const blob = new Blob([markdown], {type: 'text/markdown;charset=utf-8'})
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = filename
    document.body.appendChild(anchor)
    anchor.click()
    document.body.removeChild(anchor)
    URL.revokeObjectURL(url)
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
    const texts = copy[locale]
    const participantMap = new Map(participants.map((p) => [p.id, p]))
    const assignment = assignments.find((a) => a.giverId === giverId)
    const giver = participantMap.get(giverId)
    const receiver = assignment ? participantMap.get(assignment.receiverId) : undefined
    if (!giver || !receiver) return ''

    const lines: string[] = []
    lines.push(texts.giftTitle)
    lines.push('')
    lines.push(texts.greeting(escapeMarkdown(giver.name)))
    lines.push('')
    lines.push(texts.buyingFor)
    lines.push('')
    const profileInfo = receiver.profileUrl
        ? texts.profile(escapeMarkdown(receiver.profileUrl))
        : ''
    lines.push(`- **${escapeMarkdown(receiver.name)}**${profileInfo}`)
    lines.push('')
    lines.push(texts.secret)
    lines.push('')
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
