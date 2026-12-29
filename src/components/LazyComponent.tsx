import { Component, useEffect, useEffectEvent, useState } from 'react'
import type { ComponentType, ReactNode } from 'react'

interface LazyProps<P> {
  props: P
  fallback?: ReactNode
  error?: ReactNode
  onError?: () => void
}

/**
 * Load a component on demand. Prefetch and render share one import, and a
 * failed import is forgotten so the next mount retries it.
 */
export function lazyComponent<P extends object>(loader: () => Promise<{ default: ComponentType<P> }>) {
  let loaded: ComponentType<P> | null = null
  let pending: Promise<ComponentType<P>> | null = null
  const load = () =>
    (pending ??= loader().then(
      (mod) => (loaded = mod.default),
      (error: unknown) => {
        pending = null
        throw error
      },
    ))

  function Lazy({ props, fallback = null, error = null, onError }: LazyProps<P>) {
    const [Loaded, setLoaded] = useState(() => loaded)
    const [failed, setFailed] = useState(false)
    const fail = useEffectEvent(() => {
      setFailed(true)
      onError?.()
    })

    useEffect(() => {
      if (Loaded) return
      let active = true
      load().then(
        (next) => active && setLoaded(() => next),
        () => active && fail(),
      )
      return () => {
        active = false
      }
    }, [Loaded])

    if (failed) return error
    if (!Loaded) return fallback
    return (
      <Boundary fallback={error} onError={onError}>
        <Loaded {...props} />
      </Boundary>
    )
  }

  return {
    Lazy,
    load,
    prefetch: () => void load().catch(() => {}),
  }
}

interface BoundaryProps {
  fallback: ReactNode
  onError?: () => void
  children: ReactNode
}

/** Keeps a crash in a lazily loaded component from unmounting the page. */
class Boundary extends Component<BoundaryProps, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch() {
    this.props.onError?.()
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
