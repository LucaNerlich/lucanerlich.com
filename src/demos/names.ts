/**
 * Closed registry of interactive demo names that Markdown may embed via
 * `{{demo:Name}}`. Keep this list in sync with `registry.ts`.
 */
export const DEMO_NAMES = [
    'AsyncTimelineDemo',
    'BoxModelDemo',
    'CardContainerDemo',
    'ContainerVsMediaDemo',
    'DomWorkshopDemo',
    'EventBubblingDemo',
    'FlexboxDemo',
    'GridDemo',
    'IntlFormatDemo',
    'PositionDemo',
    'StorageDemo',
    'TransitionDemo',
    'AppsIndex',
    'SplitterApp',
    'WichtelnApp',
    'MermaidPlayground',
] as const

export type DemoName = (typeof DEMO_NAMES)[number]

export function isDemoName(name: string): name is DemoName {
    return (DEMO_NAMES as readonly string[]).includes(name)
}
