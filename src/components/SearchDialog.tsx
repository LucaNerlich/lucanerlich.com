import { useRef } from 'react'
import type { ReactNode, RefObject } from 'react'
import { useModalFocus } from '../lib/useModalFocus'

interface SearchDialogProps {
  hasToc: boolean
  onClose: () => void
  triggerRef?: RefObject<HTMLElement | null>
  children: ReactNode
}

export default function SearchDialog({ hasToc, onClose, triggerRef, children }: SearchDialogProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  useModalFocus(true, panelRef, onClose, triggerRef)

  return (
    <div
      className={`search-overlay${hasToc ? ' has-toc' : ''}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        className="search-palette"
        role="dialog"
        aria-modal="true"
        aria-label="Search documentation"
      >
        {children}
      </div>
    </div>
  )
}

export function SearchStatus({ failed = false, onClose }: { failed?: boolean; onClose: () => void }) {
  return (
    <div className="search-palette-body" aria-busy={!failed}>
      <p className="search-message" role={failed ? 'alert' : 'status'}>
        {failed ? "Search couldn't be loaded. Check your connection and try again." : 'Loading search…'}
      </p>
      <button type="button" autoFocus={failed} onClick={onClose}>
        Close
      </button>
      {failed && (
        <button type="button" onClick={() => window.location.reload()}>
          Reload
        </button>
      )}
    </div>
  )
}
