import type {ReactNode} from 'react'
import {lazy, Suspense} from 'react'

const WichtelnApp = lazy(() => import('./_WichtelnApp'))

export default function WichtelnAppDemo(): ReactNode {
    return (
        <Suspense
            fallback={<div style={{padding: '2rem', textAlign: 'center'}}>Loading…</div>}
        >
            <WichtelnApp />
        </Suspense>
    )
}
