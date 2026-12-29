import { useEffect, useRef, type RefObject } from 'react'

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]'

const activeModals: symbol[] = []

/**
 * Shared modal focus contract: inert the rest of the page, trap Tab inside
 * the panel, close on Escape, and restore focus to the trigger on close.
 */
export function useModalFocus(
  open: boolean,
  panelRef: RefObject<HTMLElement | null>,
  onClose?: () => void,
  triggerRef?: RefObject<HTMLElement | null>,
  restoreFocusRef?: RefObject<boolean>,
): void {
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return
    const panel = panelRef.current
    if (!panel) return

    const modal = Symbol()
    activeModals.push(modal)
    const trigger =
      triggerRef?.current ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : null)
    const changed: HTMLElement[] = []
    let current: HTMLElement | null = panel
    while (current !== null && current !== document.body) {
      const parent: HTMLElement | null = current.parentElement
      if (!parent) break
      for (const sibling of Array.from(parent.children)) {
        if (sibling === current || !(sibling instanceof HTMLElement)) continue
        if (sibling.matches('[data-modal-backdrop]')) continue
        if (!sibling.inert) {
          sibling.inert = true
          changed.push(sibling)
        }
      }
      current = parent
    }

    if (!panel.contains(document.activeElement)) {
      panel.querySelector<HTMLElement>(FOCUSABLE)?.focus()
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (activeModals[activeModals.length - 1] !== modal) return
      if (event.key === 'Escape') {
        if (!onCloseRef.current) return
        event.preventDefault()
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab') return
      const focusable = Array.from(
        panel.querySelectorAll<HTMLElement>(FOCUSABLE),
      ).filter((el) => el.tabIndex !== -1)
      if (focusable.length === 0) {
        event.preventDefault()
        return
      }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const active = document.activeElement
      if (event.shiftKey) {
        if (active === first || !panel.contains(active)) {
          event.preventDefault()
          last.focus()
        }
      } else if (active === last || !panel.contains(active)) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      const index = activeModals.indexOf(modal)
      if (index !== -1) activeModals.splice(index, 1)
      for (const element of changed) element.inert = false
      if (restoreFocusRef?.current !== false && trigger?.isConnected) trigger.focus()
    }
  }, [open, panelRef, triggerRef])
}
