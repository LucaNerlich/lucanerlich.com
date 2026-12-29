// Bilingual UI copy. The docs site is English-first; German is offered when
// the browser locale starts with `de`. No i18n framework needed.

import {
    detectLocale,
    interpolate,
    type Locale,
    type MessageParams,
} from '../../../lib/i18n'

export {detectLocale}
export type {Locale}

type Dict = Record<string, string>

const en = {
    title: 'Wichteln',
    subtitle:
        'Run your gift exchange - manage participants, assign names at random, and export the results.',
    noJsHint: 'The participant list and draw require JavaScript.',
    errorPersist:
        'The Wichteln list could not be saved. It will be lost when you reload the page.',
    errorDuplicateNames:
        'Several participants are named {names}. Please use unique names before drawing.',
    errorMinParticipants: 'At least 2 participants are required for the draw.',
    addHeading: 'Add participant',
    editHeading: 'Edit participant',
    nameLabel: 'Name',
    namePlaceholder: 'e.g. Alex Doe',
    profileUrlLabel: 'Profile URL (Steam / GOG)',
    profileUrlPlaceholder:
        'https://steamcommunity.com/id/... or https://www.gog.com/u/...',
    addButton: 'Add',
    saveButton: 'Save',
    cancelButton: 'Cancel',
    participantsHeading: 'Participants ({count})',
    emptyParticipants: 'Add the first participant to get started.',
    profileLink: 'Profile',
    editAction: 'Edit',
    deleteAction: 'Delete',
    editAria: 'Edit {name}',
    deleteAria: 'Delete {name}',
    actionsHeading: 'Actions',
    shuffleButton: 'Shuffle & assign',
    exportButton: 'Export as Markdown',
    resetAssignmentsButton: 'Reset assignments',
    clearAllButton: 'Delete all data',
    minParticipantsHint: 'At least 2 participants are required for the draw.',
    assignmentsHeading: 'Assignments',
    assignmentsHint:
        'This list is for the organizer only. Download a separate file for each participant to keep their assignment secret.',
    ownFileButton: 'Own file',
    ownFileAria: "Download own file for {name}",
    errorCloseAria: 'Close',
    confirmAddResets: 'The existing assignments will be reset. Continue?',
    confirmDeleteWithAssignments:
        'Delete "{name}"? The existing assignments will be reset.',
    confirmDelete: 'Delete "{name}"?',
    fallbackParticipant: 'participant',
    confirmResetAssignments: 'Reset assignments?',
    confirmClearAll: 'Delete all data? This cannot be undone.',
    errorNameEmpty: 'Name must not be empty',
    errorNameTooShort: 'Name must be at least 2 characters long',
    errorNameTooLong: 'Name must be at most 100 characters long',
    errorNameTaken: 'This name is already taken.',
    errorProfileProtocol: 'Enter a valid URL that starts with http:// or https://',
    errorProfileHost: 'Enter a valid Steam or GOG URL',
    errorProfileInvalid:
        'Enter a valid URL (e.g. https://steamcommunity.com/id/... or https://www.gog.com/u/...)',
    exportResultsTitle: 'Wichteln results',
    exportCreatedOn: 'Created on: {date}',
    exportProfile: ' (Profile: {url})',
    exportGiftTitle: 'Your Wichteln gift',
    exportGreeting: 'Hi {name},',
    exportBuyingFor: 'You are buying a gift for:',
    exportSecret: 'Please do not tell anyone!',
} satisfies Dict

const de: Record<keyof typeof en, string> = {
    ...en,
    subtitle:
        'Organisiere deine Wichtelrunde - Teilnehmer verwalten, zufällig zuordnen und Ergebnisse exportieren.',
    noJsHint: 'Teilnehmerliste und Auslosung benötigen JavaScript.',
    errorPersist:
        'Die Wichtel-Liste konnte nicht gespeichert werden. Sie geht beim Neuladen verloren.',
    errorDuplicateNames:
        'Mehrere Teilnehmer heißen {names}. Bitte vor dem Zuordnen eindeutige Namen vergeben.',
    errorMinParticipants: 'Mindestens 2 Teilnehmer für die Zuordnung erforderlich.',
    addHeading: 'Teilnehmer hinzufügen',
    editHeading: 'Teilnehmer bearbeiten',
    nameLabel: 'Name',
    namePlaceholder: 'z.B. Max Mustermann',
    profileUrlLabel: 'Profil-URL (Steam / GOG)',
    profileUrlPlaceholder:
        'https://steamcommunity.com/id/... oder https://www.gog.com/u/...',
    addButton: 'Hinzufügen',
    saveButton: 'Speichern',
    cancelButton: 'Abbrechen',
    participantsHeading: 'Teilnehmer ({count})',
    emptyParticipants: 'Füge den ersten Teilnehmer hinzu, um zu starten.',
    profileLink: 'Profil',
    editAction: 'Bearbeiten',
    deleteAction: 'Löschen',
    editAria: '{name} bearbeiten',
    deleteAria: '{name} löschen',
    actionsHeading: 'Aktionen',
    shuffleButton: 'Shuffle & Zuordnen',
    exportButton: 'Als Markdown exportieren',
    resetAssignmentsButton: 'Zuordnungen zurücksetzen',
    clearAllButton: 'Alle Daten löschen',
    minParticipantsHint: 'Mindestens 2 Teilnehmer für die Zuordnung erforderlich.',
    assignmentsHeading: 'Zuordnungen',
    assignmentsHint:
        'Diese Liste ist nur für die Organisation gedacht. Lade für jeden Teilnehmer eine eigene Datei herunter, um die Zuordnung geheim zu halten.',
    ownFileButton: 'Eigene Datei',
    ownFileAria: 'Eigene Datei für {name} herunterladen',
    errorCloseAria: 'Schließen',
    confirmAddResets: 'Die bestehenden Zuordnungen werden zurückgesetzt. Fortfahren?',
    confirmDeleteWithAssignments:
        '"{name}" löschen? Die bestehenden Zuordnungen werden dabei zurückgesetzt.',
    confirmDelete: '"{name}" löschen?',
    fallbackParticipant: 'Teilnehmer',
    confirmResetAssignments: 'Zuordnungen zurücksetzen?',
    confirmClearAll: 'Alle Daten löschen? Dies kann nicht rückgängig gemacht werden.',
    errorNameEmpty: 'Name darf nicht leer sein',
    errorNameTooShort: 'Name muss mindestens 2 Zeichen lang sein',
    errorNameTooLong: 'Name darf maximal 100 Zeichen lang sein',
    errorNameTaken: 'Dieser Name ist bereits vergeben.',
    errorProfileProtocol:
        'Bitte gib eine gültige URL ein, die mit http:// oder https:// beginnt',
    errorProfileHost: 'Bitte gib eine gültige Steam- oder GOG-URL ein',
    errorProfileInvalid:
        'Bitte gib eine gültige URL ein (z.B. https://steamcommunity.com/id/... oder https://www.gog.com/u/...)',
    exportResultsTitle: 'Wichteln Ergebnisse',
    exportCreatedOn: 'Erstellt am: {date}',
    exportProfile: ' (Profil: {url})',
    exportGiftTitle: 'Dein Wichtel-Geschenk',
    exportGreeting: 'Hallo {name},',
    exportBuyingFor: 'Du beschenkst:',
    exportSecret: 'Bitte niemandem verraten!',
}

export type MessageKey = keyof typeof en

const catalogs: Record<Locale, Dict> = {en, de}

export type Messages = {
    t: (key: MessageKey, params?: MessageParams) => string
}

export const createMessages = (locale: Locale = detectLocale()): Messages => {
    const dict = catalogs[locale] ?? en
    return {
        t: (key, params) =>
            interpolate(dict[key] ?? en[key] ?? String(key), params),
    }
}
