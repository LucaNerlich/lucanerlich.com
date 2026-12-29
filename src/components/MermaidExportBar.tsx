import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  copyMermaidPng,
  copyMermaidSource,
  copyMermaidSvg,
  downloadMermaidPng,
  downloadMermaidSource,
  downloadMermaidSvg,
  placeMermaidExportPanel,
  readMermaidSource,
} from '../lib/mermaid-download'
import { ChevronIcon, CopyIcon, DownloadIcon } from './Icons'

export interface MermaidExportAction {
  menu: 'download' | 'copy'
  label: string
  ariaLabel: string
  fromSource: boolean
  run: () => void | Promise<void>
}

interface MermaidExportBarProps {
  figure: () => HTMLElement
  source: string | null
  index?: number
  disabled?: boolean
  diagramDisabled?: boolean
  sourceDisabled?: boolean
  /** Replaces the default error handling when the caller reports its own status. */
  onExport?: (action: MermaidExportAction) => void
}

/** Download and Copy menus for a Mermaid diagram. */
export function MermaidExportBar({
  figure,
  source,
  index = 0,
  disabled = false,
  diagramDisabled = false,
  sourceDisabled = false,
  onExport,
}: MermaidExportBarProps) {
  const action = (
    menu: MermaidExportAction['menu'],
    label: string,
    ariaLabel: string,
    run: () => void | Promise<void>,
    fromSource = false,
  ): MermaidExportAction => ({ menu, label, ariaLabel, fromSource, run })

  const download = [
    action('download', 'PNG', 'Download diagram as PNG', () => downloadMermaidPng(figure(), index)),
    action('download', 'SVG', 'Download diagram as SVG', () => downloadMermaidSvg(figure(), index)),
    ...(source === null
      ? []
      : [action('download', '.mmd', 'Download Mermaid source', () => downloadMermaidSource(source, index), true)]),
  ]
  const copy = [
    ...(source === null
      ? []
      : [action('copy', 'Mermaid', 'Copy Mermaid source to clipboard', () => copyMermaidSource(source), true)]),
    action('copy', 'SVG', 'Copy diagram SVG to clipboard', () => copyMermaidSvg(figure())),
    action('copy', 'PNG', 'Copy diagram PNG to clipboard', () => copyMermaidPng(figure())),
  ]
  const shared = { disabled, diagramDisabled, sourceDisabled, onExport }

  return (
    <>
      <ExportMenu id="download" label="Download" icon={<DownloadIcon width={16} height={16} />} items={download} {...shared} />
      <ExportMenu id="copy" label="Copy" icon={<CopyIcon width={16} height={16} />} items={copy} {...shared} />
    </>
  )
}

interface ExportMenuProps {
  id: MermaidExportAction['menu']
  label: string
  icon: ReactNode
  items: MermaidExportAction[]
  disabled: boolean
  diagramDisabled: boolean
  sourceDisabled: boolean
  onExport?: (action: MermaidExportAction) => void
}

function ExportMenu({ id, label, icon, items, disabled, diagramDisabled, sourceDisabled, onExport }: ExportMenuProps) {
  const panelId = useId()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState(false)
  const ariaLabel = `${label} diagram`

  useEffect(() => {
    if (!open) return
    // Fixed panels track the viewport; close on scroll/resize so they
    // never float detached from the trigger after layout moves.
    const close = () => panelRef.current?.hidePopover()
    window.addEventListener('resize', close)
    document.addEventListener('scroll', close, true)
    return () => {
      window.removeEventListener('resize', close)
      document.removeEventListener('scroll', close, true)
    }
  }, [open])

  useEffect(() => {
    if (!failed) return
    const timer = window.setTimeout(() => setFailed(false), 2000)
    return () => window.clearTimeout(timer)
  }, [failed])

  const run = (item: MermaidExportAction) => {
    panelRef.current?.hidePopover()
    if (onExport) return onExport(item)
    void Promise.resolve()
      .then(item.run)
      .catch((error: unknown) => {
        console.error('[mermaid-download]', error)
        setFailed(true)
      })
  }

  return (
    <div className="mermaid-export-menu" data-menu={id}>
      <button
        ref={triggerRef}
        type="button"
        className="mermaid-download"
        popoverTarget={panelId}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={ariaLabel}
        aria-invalid={failed || undefined}
        title={label}
        disabled={disabled}
      >
        {icon}
        <span className="mermaid-download-label">{label}</span>
        <ChevronIcon className="mermaid-export-chevron" width={12} height={12} />
      </button>
      <div
        ref={panelRef}
        id={panelId}
        popover="auto"
        className="mermaid-export-panel"
        role="menu"
        aria-label={ariaLabel}
        onBeforeToggle={(event) => {
          const panel = event.currentTarget
          if (event.newState === 'open') {
            // The popover is shown right after this event, before the next paint.
            queueMicrotask(() => {
              if (triggerRef.current) placeMermaidExportPanel(triggerRef.current, panel)
            })
          }
        }}
        onToggle={(event) => setOpen(event.newState === 'open')}
      >
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            className="mermaid-export-item"
            aria-label={item.ariaLabel}
            disabled={item.fromSource ? sourceDisabled : diagramDisabled}
            onClick={() => run(item)}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  )
}

/**
 * Find `.mermaid-diagram` figures under `root` and attach export controls
 * to each. Idempotent. Returns a disposer that removes the controls.
 */
export function enhanceMermaidDiagrams(root: ParentNode): () => void {
  const cleanups: Array<() => void> = []

  root.querySelectorAll<HTMLElement>('figure.mermaid-diagram').forEach((figure, index) => {
    if (figure.hasAttribute('data-mermaid-download')) return
    if (!(figure.querySelector(':scope > svg') instanceof SVGSVGElement)) return

    figure.setAttribute('data-mermaid-download', '')
    if (getComputedStyle(figure).position === 'static') figure.style.position = 'relative'

    const bar = figure.ownerDocument.createElement('div')
    bar.className = 'mermaid-download-bar'
    bar.setAttribute('role', 'group')
    bar.setAttribute('aria-label', 'Diagram export')
    // After the SVG (and optional source script) so Pele zoom still
    // sees svg as firstElementChild.
    figure.append(bar)

    const reactRoot = createRoot(bar)
    reactRoot.render(
      <MermaidExportBar figure={() => figure} source={readMermaidSource(figure)} index={index} />,
    )

    cleanups.push(() => {
      bar.remove()
      figure.removeAttribute('data-mermaid-download')
      queueMicrotask(() => reactRoot.unmount())
    })
  })

  return () => {
    for (const dispose of cleanups) dispose()
  }
}
