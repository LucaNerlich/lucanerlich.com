import type {ComponentType} from 'react'
import {DEMO_NAMES, type DemoName, isDemoName} from './names'

export {DEMO_NAMES, isDemoName}
export type {DemoName}

type DemoComponent = ComponentType

export const demoLoaders: Record<DemoName, () => Promise<DemoComponent>> = {
    AsyncTimelineDemo: () =>
        import('./javascript/AsyncTimelineDemo').then((mod) => mod.default),
    BoxModelDemo: () => import('./css/BoxModelDemo').then((mod) => mod.default),
    CardContainerDemo: () =>
        import('./css/CardContainerDemo').then((mod) => mod.default),
    ContainerVsMediaDemo: () =>
        import('./css/ContainerVsMediaDemo').then((mod) => mod.default),
    DomWorkshopDemo: () =>
        import('./javascript/DomWorkshopDemo').then((mod) => mod.default),
    EventBubblingDemo: () =>
        import('./javascript/EventBubblingDemo').then((mod) => mod.default),
    FlexboxDemo: () => import('./css/FlexboxDemo').then((mod) => mod.default),
    GridDemo: () => import('./css/GridDemo').then((mod) => mod.default),
    IntlFormatDemo: () =>
        import('./javascript/IntlFormatDemo').then((mod) => mod.default),
    PositionDemo: () => import('./css/PositionDemo').then((mod) => mod.default),
    StorageDemo: () =>
        import('./javascript/StorageDemo').then((mod) => mod.default),
    TransitionDemo: () =>
        import('./css/TransitionDemo').then((mod) => mod.default),
    AppsIndex: () => import('../apps/AppsIndexDemo').then((mod) => mod.default),
    SplitterApp: () =>
        import('../apps/splitter/SplitterAppDemo').then((mod) => mod.default),
    WichtelnApp: () =>
        import('../apps/wichteln/WichtelnAppDemo').then((mod) => mod.default),
    MermaidPlayground: () =>
        import('../apps/mermaid-playground/MermaidPlaygroundDemo').then(
            (mod) => mod.default,
        ),
}
