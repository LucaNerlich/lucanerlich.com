import type {ReactNode} from 'react'
import {lazy, Suspense} from 'react'

const MermaidPlayground = lazy(() => import('./_MermaidPlayground'))

export default function MermaidPlaygroundDemo(): ReactNode {
    return (
        <Suspense
            fallback={
                <div style={{padding: '2rem', textAlign: 'center'}}>Loading…</div>
            }
        >
            <MermaidPlayground />
        </Suspense>
    )
}
