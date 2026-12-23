export type NavSequence = {
    next: () => number
    isCurrent: (token: number) => boolean
}

/** Generation guard for ignoring superseded async navigation work. */
export function createNavSequence(): NavSequence {
    let current = 0
    return {
        next: () => {
            current += 1
            return current
        },
        isCurrent: (token: number) => token === current,
    }
}
