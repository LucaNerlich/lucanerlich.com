import type {ComponentType} from 'react'
import {DEMO_MODULES, type DemoName} from './registry'

const modules = import.meta.glob<ComponentType>(
    ['./*/*Demo.tsx', '../apps/*Demo.tsx', '../apps/*/_*.tsx'],
    {import: 'default'},
)

export function loadDemo(name: DemoName): Promise<ComponentType> {
    return modules[DEMO_MODULES[name]]()
}
