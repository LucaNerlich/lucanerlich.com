export async function mountIslands<I extends { name: string }, C>(
    items: readonly I[],
    options: {
        load: (name: string) => Promise<C>
        mount: (item: I, component: C) => void
        shouldCancel?: () => boolean
        onError?: (name: string, error: unknown) => void
    },
): Promise<void> {
    for (const item of items) {
        try {
            const component = await options.load(item.name)
            if (options.shouldCancel?.()) return
            options.mount(item, component)
        } catch (error) {
            options.onError?.(item.name, error)
        }
    }
}
