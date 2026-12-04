import type {ReactNode} from 'react'

const links = [
    {href: '/apps/', label: 'Apps'},
    {href: '/changelog/', label: 'Changelog'},
    {href: '/imprint/', label: 'Imprint'},
    {href: '/privacy/', label: 'Privacy'},
] as const

export default function SiteFooter(): ReactNode {
    const year = new Date().getFullYear()

    return (
        <footer className="site-footer" aria-label="Site">
            <nav className="site-footer-nav" aria-label="Legal and more">
                <ul>
                    {links.map((link) => (
                        <li key={link.href}>
                            <a href={link.href}>{link.label}</a>
                        </li>
                    ))}
                </ul>
            </nav>
            <p className="site-footer-copy">
                Copyright © {year} Luca Nerlich
            </p>
        </footer>
    )
}
