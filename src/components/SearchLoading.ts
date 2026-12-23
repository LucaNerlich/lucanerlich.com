import { createElement, useRef, type ReactNode } from 'react'
import { useModalFocus } from '../lib/useModalFocus'

interface SearchLoadingProps {
  showToc: boolean
  onClose: () => void
}

export default function SearchLoading({ showToc, onClose }: SearchLoadingProps): ReactNode {
  const panelRef = useRef<HTMLDivElement>(null)
  useModalFocus(true, panelRef, onClose)
  return createElement(
    'div',
    { className: `search-overlay${showToc ? ' has-toc' : ''}` },
    createElement(
      'div',
      {
        ref: panelRef,
        className: 'search-palette',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': 'Search documentation',
        'aria-busy': 'true',
      },
      createElement(
        'div',
        { className: 'search-palette-body' },
        createElement('p', { className: 'search-message', role: 'status' }, 'Loading search…'),
        createElement(
          'button',
          { type: 'button', autoFocus: true, onClick: onClose },
          'Close',
        ),
      ),
    ),
  )
}
