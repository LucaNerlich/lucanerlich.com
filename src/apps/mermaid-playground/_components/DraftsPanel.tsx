import {useEffect, useState, type ReactNode} from 'react'
import {
    MAX_NAMED_DRAFTS,
    deleteNamedDraft,
    listNamedDrafts,
    saveNamedDraft,
    type NamedDraft,
} from '../_lib/drafts'
import {readLocalSource} from '../_lib/persist'
import styles from '../mermaid-playground.module.css'

type DraftsPanelProps = {
    source: string
    onLoad: (source: string) => void
}

function formatWhen(timestamp: number): string {
    const date = new Date(timestamp)
    if (Number.isNaN(date.getTime())) return 'Unknown date'
    try {
        return new Intl.DateTimeFormat(undefined, {
            dateStyle: 'medium',
            timeStyle: 'short',
        }).format(date)
    } catch {
        return 'Unknown date'
    }
}

export default function DraftsPanel({
    source,
    onLoad,
}: DraftsPanelProps): ReactNode {
    const [drafts, setDrafts] = useState<NamedDraft[]>([])
    const [name, setName] = useState('')
    const [note, setNote] = useState<string | null>(null)
    const [autosavePreview, setAutosavePreview] = useState<string | null>(null)

    const refresh = () => {
        setDrafts(listNamedDrafts())
        setAutosavePreview(readLocalSource())
    }

    useEffect(() => {
        refresh()
    }, [source])

    const handleSave = () => {
        const saved = saveNamedDraft(name || 'Untitled draft', source)
        if (!saved) {
            const current = listNamedDrafts()
            setDrafts(current)
            setNote(
                current.length >= MAX_NAMED_DRAFTS
                    ? `Named draft limit reached (${MAX_NAMED_DRAFTS}). Delete one first.`
                    : 'Could not save draft (storage unavailable).',
            )
            return
        }
        setName('')
        setNote(`Saved “${saved.name}”.`)
        refresh()
    }

    const handleDelete = (id: string) => {
        if (!deleteNamedDraft(id)) {
            setNote('Could not delete draft (storage unavailable).')
            return
        }
        setNote('Draft deleted.')
        refresh()
    }

    return (
        <div className={styles.sidePanel}>
            <p className={styles.sideHint}>
                <strong>My draft</strong> is the live autosave in this browser
                (also mirrored into <code>?s=</code>).{' '}
                <strong>Examples</strong> live under Gallery. Named slots below
                are explicit saves you can reload later.
            </p>

            <section className={styles.draftBlock} aria-label="Live autosave">
                <h3 className={styles.builderHeading}>My draft (autosave)</h3>
                <p className={styles.snippetDescription}>
                    {autosavePreview
                        ? `${autosavePreview.trim().split('\n')[0]}…`
                        : 'No local autosave yet.'}
                </p>
                <button
                    type="button"
                    className={styles.secondaryButton}
                    disabled={!autosavePreview}
                    onClick={() => {
                        if (autosavePreview) onLoad(autosavePreview)
                    }}
                >
                    Reload autosave
                </button>
            </section>

            <section className={styles.draftBlock} aria-label="Save named draft">
                <h3 className={styles.builderHeading}>Save current as…</h3>
                <div className={styles.field}>
                    <label htmlFor="draft-name">Name</label>
                    <input
                        id="draft-name"
                        value={name}
                        placeholder="Sprint review diagram"
                        maxLength={48}
                        onChange={(event) => setName(event.target.value)}
                    />
                </div>
                <button
                    type="button"
                    className={styles.primaryButton}
                    onClick={handleSave}
                >
                    Save named draft
                </button>
            </section>

            {note ? (
                <p className={styles.sideHint} role="status">
                    {note}
                </p>
            ) : null}

            <section className={styles.draftBlock} aria-label="Named drafts">
                <h3 className={styles.builderHeading}>Named drafts</h3>
                {drafts.length === 0 ? (
                    <p className={styles.sideHint}>No named drafts yet.</p>
                ) : (
                    <ul className={styles.snippetList} role="list">
                        {drafts.map((draft) => (
                            <li key={draft.id}>
                                <div className={styles.draftRow}>
                                    <div>
                                        <div className={styles.snippetTitle}>
                                            {draft.name}
                                        </div>
                                        <div className={styles.snippetDescription}>
                                            {formatWhen(draft.updatedAt)} ·{' '}
                                            {draft.source.length} chars
                                        </div>
                                    </div>
                                    <div className={styles.galleryActions}>
                                        <button
                                            type="button"
                                            className={styles.secondaryButton}
                                            onClick={() => onLoad(draft.source)}
                                        >
                                            Load
                                        </button>
                                        <button
                                            type="button"
                                            className={styles.ghostButton}
                                            onClick={() => handleDelete(draft.id)}
                                        >
                                            Delete
                                        </button>
                                    </div>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </div>
    )
}
