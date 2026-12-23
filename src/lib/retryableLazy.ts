import { lazy, type ComponentType, type LazyExoticComponent } from 'react'

/** Keep a module promise across retries, dropping it after a rejected import. */
export function createRetryableLazy<P>(loader: () => Promise<{ default: ComponentType<P> }>) {
    let pending: Promise<{ default: ComponentType<P> }> | null = null
    const load = () => {
        pending ??= loader().catch((error: unknown) => {
            pending = null
            throw error
        })
        return pending
    }
    return {
        load,
        create: () => lazy(load) as LazyExoticComponent<ComponentType<P>>,
    }
}
