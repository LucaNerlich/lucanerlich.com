import {useState} from 'react'
import type {ReactNode} from 'react'
import {
    SNIPPET_CATEGORIES,
    SNIPPETS,
    type Snippet,
    type SnippetCategory,
} from '../_lib/snippets'
import styles from '../mermaid-playground.module.css'

type SnippetPanelProps = {
    onInsert: (snippet: Snippet) => void
}

export default function SnippetPanel({onInsert}: SnippetPanelProps): ReactNode {
    const [category, setCategory] = useState<SnippetCategory | 'all'>('all')

    const items =
        category === 'all'
            ? SNIPPETS
            : SNIPPETS.filter((snippet) => snippet.category === category)

    return (
        <div className={styles.sidePanel}>
            <p className={styles.sideHint}>
                Click a snippet to load it into the editor. Fragments append at
                the cursor. Drawn from the{' '}
                <a href="/building-for-the-web/mermaid-architecture-blocks/">
                    architecture cookbook
                </a>{' '}
                and{' '}
                <a href="/building-for-the-web/mermaid-diagrams/">
                    Mermaid diagrams guide
                </a>
                .
            </p>
            <div className={styles.chipRow} role="tablist" aria-label="Snippet categories">
                <button
                    type="button"
                    role="tab"
                    aria-selected={category === 'all'}
                    className={
                        category === 'all' ? styles.chipActive : styles.chip
                    }
                    onClick={() => setCategory('all')}
                >
                    All
                </button>
                {SNIPPET_CATEGORIES.map((entry) => (
                    <button
                        key={entry.id}
                        type="button"
                        role="tab"
                        aria-selected={category === entry.id}
                        className={
                            category === entry.id
                                ? styles.chipActive
                                : styles.chip
                        }
                        onClick={() => setCategory(entry.id)}
                    >
                        {entry.label}
                    </button>
                ))}
            </div>
            <ul className={styles.snippetList} role="list">
                {items.map((snippet) => (
                    <li key={snippet.id}>
                        <button
                            type="button"
                            className={styles.snippetCard}
                            onClick={() => onInsert(snippet)}
                        >
                            <span className={styles.snippetTitle}>
                                {snippet.title}
                                {snippet.fragment ? (
                                    <span className={styles.snippetBadge}>
                                        fragment
                                    </span>
                                ) : null}
                            </span>
                            <span className={styles.snippetDescription}>
                                {snippet.description}
                            </span>
                        </button>
                    </li>
                ))}
            </ul>
        </div>
    )
}
