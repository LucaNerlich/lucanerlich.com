import type {ReactNode} from 'react'
import {lazy, Suspense} from 'react'

const SplitterApp = lazy(() => import('./_SplitterApp'))

export default function SplitterAppDemo(): ReactNode {
    return (
        <Suspense
            fallback={
                <div style={{padding: '2rem', textAlign: 'center'}}>Loading…</div>
            }
        >
            <SplitterApp />
        </Suspense>
    )
}
