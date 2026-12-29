/** Closed registry of interactive demos that Markdown may embed via `{{demo:Name}}`. */
export const DEMO_MODULES = {
    AsyncTimelineDemo: './javascript/AsyncTimelineDemo.tsx',
    BoxModelDemo: './css/BoxModelDemo.tsx',
    CardContainerDemo: './css/CardContainerDemo.tsx',
    ContainerVsMediaDemo: './css/ContainerVsMediaDemo.tsx',
    DomWorkshopDemo: './javascript/DomWorkshopDemo.tsx',
    EventBubblingDemo: './javascript/EventBubblingDemo.tsx',
    FlexboxDemo: './css/FlexboxDemo.tsx',
    GridDemo: './css/GridDemo.tsx',
    IntlFormatDemo: './javascript/IntlFormatDemo.tsx',
    PositionDemo: './css/PositionDemo.tsx',
    StorageDemo: './javascript/StorageDemo.tsx',
    TransitionDemo: './css/TransitionDemo.tsx',
    AppsIndex: '../apps/AppsIndexDemo.tsx',
    SplitterApp: '../apps/splitter/_SplitterApp.tsx',
    WichtelnApp: '../apps/wichteln/_WichtelnApp.tsx',
    MermaidPlayground: '../apps/mermaid-playground/_MermaidPlayground.tsx',
} as const

export type DemoName = keyof typeof DEMO_MODULES

export function isDemoName(name: string): name is DemoName {
    return Object.hasOwn(DEMO_MODULES, name)
}
