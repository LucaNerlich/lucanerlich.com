import {useEffect, useState} from 'react'
import type {ReactNode} from 'react'
import {
    createMessages,
    detectLocale,
    type Locale,
    type MessageKey,
} from './_lib/messages'
import {getItem, removeItem, setItem} from './_lib/localStore'
import {parseWichtelnStorage} from './_lib/storage'
import {shuffleAndAssign} from './_lib/shuffle'
import {
    downloadMarkdown,
    downloadMarkdownForGiver,
} from './_lib/export'
import {
    findDuplicateNames,
    validateName,
    validateProfileUrl,
    validateUniqueName,
} from './_lib/validation'
import type {Assignment, Participant} from './_lib/types'
import styles from './wichteln.module.css'

const STORAGE_KEY = 'lucanerlich-wichteln-state'

type WichtelnState = {
    participants: Participant[]
    assignments: Assignment[]
}

const EMPTY_STATE: WichtelnState = {participants: [], assignments: []}

type FormErrors = {
    name?: MessageKey | null
    profileUrl?: MessageKey | null
}

export default function WichtelnApp(): ReactNode {
    const [hydrated, setHydrated] = useState(false)
    const [locale, setLocale] = useState<Locale>('en')
    const {t} = createMessages(locale)

    const [state, setState] = useState<WichtelnState>(EMPTY_STATE)
    const {participants, assignments} = state
    const [newName, setNewName] = useState('')
    const [newProfileUrl, setNewProfileUrl] = useState('')
    const [editingId, setEditingId] = useState<string | null>(null)
    const [formErrors, setFormErrors] = useState<FormErrors>({})
    const [persistFailed, setPersistFailed] = useState(false)
    const [actionError, setActionError] = useState<MessageKey | null>(null)

    useEffect(() => {
        setLocale(detectLocale())
        const readStoredState = () => {
            setState(parseWichtelnStorage(getItem<unknown>(STORAGE_KEY)) ?? EMPTY_STATE)
        }
        readStoredState()
        setHydrated(true)

        // Another tab persists the whole list, so mirror its writes instead of
        // overwriting them with this tab's stale copy.
        const onStorage = (event: StorageEvent) => {
            if (event.key === null || event.key === STORAGE_KEY) readStoredState()
        }
        window.addEventListener('storage', onStorage)
        return () => window.removeEventListener('storage', onStorage)
    }, [])

    const update = (next: WichtelnState) => {
        setState(next)
        const saved = setItem(STORAGE_KEY, {...next, timestamp: Date.now()})
        // Keep the session usable, but never let the user believe a list that
        // only lives in memory is persisted.
        setPersistFailed(!saved)
        setActionError(null)
    }

    const duplicateNames = findDuplicateNames(participants.map((p) => p.name))
    const hasDuplicateNames = duplicateNames.length > 0
    const duplicateMessage = hasDuplicateNames
        ? t('errorDuplicateNames', {
              names: duplicateNames.map((name) => `"${name}"`).join(', '),
          })
        : null
    const error =
        duplicateMessage ??
        (persistFailed
            ? t('errorPersist')
            : actionError
              ? t(actionError)
              : null)

    const clearError = () => {
        setPersistFailed(false)
        setActionError(null)
    }

    const fillForm = (participant?: Participant) => {
        setEditingId(participant?.id ?? null)
        setNewName(participant?.name ?? '')
        setNewProfileUrl(participant?.profileUrl ?? '')
        setFormErrors({})
    }

    const saveParticipant = () => {
        const nameError =
            validateName(newName) ??
            validateUniqueName(
                participants
                    .filter((p) => !editingId || p.id !== editingId)
                    .map((p) => p.name),
                newName,
            )
        const profileError = validateProfileUrl(newProfileUrl)
        setFormErrors({name: nameError, profileUrl: profileError})
        if (nameError || profileError) return

        const fields = {name: newName.trim(), profileUrl: newProfileUrl.trim()}
        if (editingId) {
            update({
                participants: participants.map((p) =>
                    p.id === editingId ? {...p, ...fields} : p,
                ),
                assignments,
            })
        } else {
            if (assignments.length > 0 && !window.confirm(t('confirmAddResets'))) {
                return
            }
            update({
                participants: [...participants, {id: crypto.randomUUID(), ...fields}],
                assignments: [],
            })
        }
        fillForm()
    }

    const deleteParticipant = (id: string) => {
        const participant = participants.find((p) => p.id === id)
        const name = participant?.name ?? t('fallbackParticipant')
        const message =
            assignments.length > 0
                ? t('confirmDeleteWithAssignments', {name})
                : t('confirmDelete', {name})
        if (!window.confirm(message)) return

        update({participants: participants.filter((p) => p.id !== id), assignments: []})
        if (editingId === id) fillForm()
    }

    const handleShuffle = () => {
        if (hasDuplicateNames) return
        if (participants.length < 2) {
            setActionError('errorMinParticipants')
            return
        }
        if (assignments.length > 0 && !window.confirm(t('confirmAddResets'))) return
        update({participants, assignments: shuffleAndAssign(participants)})
    }

    const handleResetAssignments = () => {
        if (!window.confirm(t('confirmResetAssignments'))) return
        update({participants, assignments: []})
    }

    const handleClearAll = () => {
        if (!window.confirm(t('confirmClearAll'))) return
        setState(EMPTY_STATE)
        fillForm()
        clearError()
        removeItem(STORAGE_KEY)
    }

    const header = (
        <header className={styles.header}>
            <h1 className={styles.title}>{t('title')}</h1>
            <p className={styles.subtitle}>{t('subtitle')}</p>
        </header>
    )

    if (!hydrated) {
        // The storage-backed form needs the browser, but the page itself does
        // not: render the heading (and a hint) so crawlers and no-JS readers
        // do not get an empty main.
        return (
            <div className={styles.page}>
                {header}
                <p className={styles.subtitle}>{t('noJsHint')}</p>
            </div>
        )
    }

    const participantMap = new Map(participants.map((p) => [p.id, p]))

    return (
        <div className={styles.page}>
            {header}

            {error && (
                <div className={styles.errorBanner} role="alert">
                    {error}
                    {!duplicateMessage && (
                        <button
                            type="button"
                            className={styles.errorClose}
                            onClick={clearError}
                            aria-label={t('errorCloseAria')}
                        >
                            ×
                        </button>
                    )}
                </div>
            )}

            <section className={styles.section}>
                <h2 className={styles.sectionTitle}>
                    {editingId ? t('editHeading') : t('addHeading')}
                </h2>
                <form
                    className={styles.form}
                    onSubmit={(event) => {
                        event.preventDefault()
                        saveParticipant()
                    }}
                >
                    <div className={styles.field}>
                        <label htmlFor="wichteln-name">{t('nameLabel')}</label>
                        <input
                            id="wichteln-name"
                            className={styles.input}
                            value={newName}
                            onChange={(event) => {
                                const value = event.target.value
                                setNewName(value)
                                setFormErrors((previous) => ({
                                    ...previous,
                                    name: validateName(value),
                                }))
                            }}
                            placeholder={t('namePlaceholder')}
                            aria-invalid={formErrors.name ? true : undefined}
                            aria-describedby={
                                formErrors.name ? 'wichteln-name-error' : undefined
                            }
                            required
                        />
                        {formErrors.name && (
                            <p id="wichteln-name-error" className={styles.fieldError}>
                                {t(formErrors.name)}
                            </p>
                        )}
                    </div>
                    <div className={styles.field}>
                        <label htmlFor="wichteln-profile-url">
                            {t('profileUrlLabel')}
                        </label>
                        <input
                            id="wichteln-profile-url"
                            className={styles.input}
                            type="url"
                            value={newProfileUrl}
                            onChange={(event) => {
                                const value = event.target.value
                                setNewProfileUrl(value)
                                setFormErrors((previous) => ({
                                    ...previous,
                                    profileUrl: validateProfileUrl(value),
                                }))
                            }}
                            placeholder={t('profileUrlPlaceholder')}
                            aria-invalid={formErrors.profileUrl ? true : undefined}
                            aria-describedby={
                                formErrors.profileUrl
                                    ? 'wichteln-profile-url-error'
                                    : undefined
                            }
                        />
                        {formErrors.profileUrl && (
                            <p
                                id="wichteln-profile-url-error"
                                className={styles.fieldError}
                            >
                                {t(formErrors.profileUrl)}
                            </p>
                        )}
                    </div>
                    <div className={styles.formActions}>
                        <button
                            type="submit"
                            className={styles.primaryButton}
                            disabled={
                                Boolean(formErrors.name) || Boolean(formErrors.profileUrl)
                            }
                        >
                            {editingId ? t('saveButton') : t('addButton')}
                        </button>
                        {editingId && (
                            <button
                                type="button"
                                className={styles.secondaryButton}
                                onClick={() => fillForm()}
                            >
                                {t('cancelButton')}
                            </button>
                        )}
                    </div>
                </form>
            </section>

            <section className={styles.section}>
                <h2 className={styles.sectionTitle}>
                    {t('participantsHeading', {count: participants.length})}
                </h2>
                {participants.length === 0 ? (
                    <p className={styles.hint}>{t('emptyParticipants')}</p>
                ) : (
                    <ul className={styles.participantList}>
                        {participants.map((participant) => (
                            <li key={participant.id} className={styles.participantItem}>
                                <div className={styles.participantInfo}>
                                    <span className={styles.participantName}>
                                        {participant.name}
                                    </span>
                                    {participant.profileUrl && (
                                        <a
                                            href={participant.profileUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className={styles.participantProfile}
                                        >
                                            {t('profileLink')}
                                        </a>
                                    )}
                                </div>
                                <div className={styles.participantActions}>
                                    <button
                                        type="button"
                                        className={styles.actionButton}
                                        onClick={() => fillForm(participant)}
                                        aria-label={t('editAria', {
                                            name: participant.name,
                                        })}
                                    >
                                        {t('editAction')}
                                    </button>
                                    <button
                                        type="button"
                                        className={styles.actionButtonDanger}
                                        onClick={() => deleteParticipant(participant.id)}
                                        aria-label={t('deleteAria', {
                                            name: participant.name,
                                        })}
                                    >
                                        {t('deleteAction')}
                                    </button>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <section className={styles.section}>
                <h2 className={styles.sectionTitle}>{t('actionsHeading')}</h2>
                <div className={styles.actionGroup}>
                    <button
                        type="button"
                        className={styles.primaryButton}
                        onClick={handleShuffle}
                        disabled={participants.length < 2}
                    >
                        {t('shuffleButton')}
                    </button>
                    <button
                        type="button"
                        className={styles.secondaryButton}
                        onClick={() => downloadMarkdown(participants, assignments, locale)}
                        disabled={assignments.length === 0 || hasDuplicateNames}
                    >
                        {t('exportButton')}
                    </button>
                    <button
                        type="button"
                        className={styles.secondaryButton}
                        onClick={handleResetAssignments}
                        disabled={assignments.length === 0}
                    >
                        {t('resetAssignmentsButton')}
                    </button>
                    <button
                        type="button"
                        className={styles.secondaryButton}
                        onClick={handleClearAll}
                        disabled={
                            participants.length === 0 && assignments.length === 0
                        }
                    >
                        {t('clearAllButton')}
                    </button>
                </div>
                {participants.length < 2 && (
                    <p className={styles.hint}>{t('minParticipantsHint')}</p>
                )}
            </section>

            {assignments.length > 0 && !hasDuplicateNames && (
                <section className={styles.section}>
                    <h2 className={styles.sectionTitle}>{t('assignmentsHeading')}</h2>
                    <p className={styles.hint}>{t('assignmentsHint')}</p>
                    <ul className={styles.assignmentList}>
                        {assignments.map((assignment) => {
                            const giver = participantMap.get(assignment.giverId)
                            const receiver = participantMap.get(assignment.receiverId)
                            if (!giver || !receiver) return null
                            return (
                                <li
                                    key={assignment.giverId}
                                    className={styles.assignmentItem}
                                >
                                    <span className={styles.assignmentGiver}>
                                        {giver.name}
                                    </span>
                                    <span className={styles.assignmentArrow}>→</span>
                                    <span className={styles.assignmentReceiver}>
                                        {receiver.name}
                                    </span>
                                    <button
                                        type="button"
                                        className={styles.actionButton}
                                        onClick={() =>
                                            downloadMarkdownForGiver(
                                                participants,
                                                assignments,
                                                assignment.giverId,
                                                locale,
                                            )
                                        }
                                        aria-label={t('ownFileAria', {
                                            name: giver.name,
                                        })}
                                        disabled={hasDuplicateNames}
                                    >
                                        {t('ownFileButton')}
                                    </button>
                                </li>
                            )
                        })}
                    </ul>
                </section>
            )}
        </div>
    )
}
