import type {ReactNode} from 'react'
import styles from './apps.module.css'

type AppEntry = {
    slug: string
    title: string
    description: string
    icon: string
}

const APPS: AppEntry[] = [
    {
        slug: 'splitter',
        title: 'Splitter',
        description:
            'Who owes whom how much. Per-expense participants, unequal splits, multi-currency, shareable ?s= URL sessions.',
        icon: '🧮',
    },
    {
        slug: 'wichteln',
        title: 'Wichteln',
        description:
            'Run a gift exchange: manage participants, draw names at random, and export a secret assignment file for each person.',
        icon: '🎁',
    },
    {
        slug: 'mermaid-playground',
        title: 'Mermaid playground',
        description:
            'CodeMirror Mermaid editor with builders, gallery, named drafts, Pele preview, and SVG/PNG export.',
        icon: '📐',
    },
]

export default function AppsIndexDemo(): ReactNode {
    return (
        <div className={styles.page}>
            <header className={styles.header}>
                <h1 className={styles.title}>Apps</h1>
                <p className={styles.subtitle}>
                    Small, self-contained tools. No accounts, no backend - each app's state
                    lives entirely in your browser or its URL.
                </p>
            </header>
            <ul className={styles.grid} role="list">
                {APPS.map((app) => (
                    <li key={app.slug}>
                        <a href={`/apps/${app.slug}/`} className={styles.card}>
                            <span className={styles.icon} aria-hidden>
                                {app.icon}
                            </span>
                            <h2 className={styles.cardTitle}>{app.title}</h2>
                            <p className={styles.cardDescription}>{app.description}</p>
                            <span className={styles.cardOpen}>Open →</span>
                        </a>
                    </li>
                ))}
            </ul>
        </div>
    )
}
