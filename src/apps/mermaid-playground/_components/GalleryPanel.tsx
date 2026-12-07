import {useState, type ReactNode} from 'react'
import {
    GALLERY_CATEGORIES,
    GALLERY_ITEMS,
    galleryByCategory,
    previewSource,
    type GalleryItem,
} from '../_lib/gallery'
import {SNIPPETS, type Snippet, type SnippetCategory} from '../_lib/snippets'
import styles from '../mermaid-playground.module.css'

type GalleryPanelProps = {
    onLoad: (item: GalleryItem | Snippet) => void
}

const FRAGMENTS = SNIPPETS.filter((snippet) => snippet.fragment)

function isGalleryItem(item: GalleryItem | Snippet): item is GalleryItem {
    return 'tip' in item || 'guideHref' in item || !item.fragment
}

export default function GalleryPanel({onLoad}: GalleryPanelProps): ReactNode {
    const [category, setCategory] = useState<
        SnippetCategory | 'all' | 'fragments'
    >('all')

    const items: Array<GalleryItem | Snippet> =
        category === 'fragments'
            ? FRAGMENTS
            : galleryByCategory(category === 'all' ? 'all' : category)

    return (
        <div className={styles.sidePanel}>
            <p className={styles.sideHint}>
                One-click starters with tips and deep links into the{' '}
                <a href="/building-for-the-web/mermaid-diagrams/">
                    Mermaid diagrams guide
                </a>{' '}
                and{' '}
                <a href="/building-for-the-web/mermaid-architecture-blocks/">
                    architecture cookbook
                </a>
                . Examples replace the editor; fragments append at the cursor.
            </p>

            <div
                className={styles.chipRow}
                role="tablist"
                aria-label="Gallery categories"
            >
                {GALLERY_CATEGORIES.map((entry) => (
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
                <button
                    type="button"
                    role="tab"
                    aria-selected={category === 'fragments'}
                    className={
                        category === 'fragments'
                            ? styles.chipActive
                            : styles.chip
                    }
                    onClick={() => setCategory('fragments')}
                >
                    Fragments
                </button>
            </div>

            <ul className={styles.galleryList} role="list">
                {items.map((item) => {
                    const tip =
                        isGalleryItem(item) && typeof item.tip === 'string'
                            ? item.tip
                            : null
                    const guideHref =
                        isGalleryItem(item) && typeof item.guideHref === 'string'
                            ? item.guideHref
                            : null
                    const guideLabel =
                        isGalleryItem(item) && typeof item.guideLabel === 'string'
                            ? item.guideLabel
                            : 'Guide'
                    return (
                        <li key={item.id}>
                            <article className={styles.galleryItem}>
                                <div className={styles.galleryHeader}>
                                    <h3 className={styles.galleryTitle}>
                                        {item.title}
                                        {item.fragment ? (
                                            <span className={styles.snippetBadge}>
                                                fragment
                                            </span>
                                        ) : (
                                            <span className={styles.snippetBadge}>
                                                example
                                            </span>
                                        )}
                                    </h3>
                                    <p className={styles.snippetDescription}>
                                        {item.description}
                                    </p>
                                </div>
                                <pre
                                    className={styles.galleryPreview}
                                    aria-hidden="true"
                                >
                                    {previewSource(item.source, 5)}
                                </pre>
                                {tip ? (
                                    <p className={styles.galleryTip}>{tip}</p>
                                ) : null}
                                <div className={styles.galleryActions}>
                                    <button
                                        type="button"
                                        className={styles.primaryButton}
                                        onClick={() => onLoad(item)}
                                    >
                                        {item.fragment
                                            ? 'Insert fragment'
                                            : 'Load example'}
                                    </button>
                                    {guideHref ? (
                                        <a
                                            className={styles.textLink}
                                            href={guideHref}
                                        >
                                            {guideLabel}
                                        </a>
                                    ) : null}
                                </div>
                            </article>
                        </li>
                    )
                })}
            </ul>

            {items.length === 0 ? (
                <p className={styles.sideHint}>No items in this category.</p>
            ) : null}

            {category === 'all' ? (
                <p className={styles.sideHint}>
                    {GALLERY_ITEMS.length} curated examples available.
                </p>
            ) : null}
        </div>
    )
}
