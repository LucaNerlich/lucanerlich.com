import type {ReactNode} from 'react';
import {useEffect, useRef, useState} from 'react';

import styles from './DemoShell.module.css';

type DemoShellProps = {
    title: string;
    ariaLabel?: string;
    hint?: string;
    controls?: ReactNode;
    footer?: ReactNode;
    children: ReactNode;
    resizable?: boolean;
};

export default function DemoShell({
    title,
    ariaLabel,
    hint,
    controls,
    footer,
    children,
    resizable = false,
}: DemoShellProps): ReactNode {
    const controlsNode = controls ? (
        <div className={resizable ? styles.resizeControls : styles.controls}>{controls}</div>
    ) : null;
    const footerNode = footer ? (
        <p className={resizable ? styles.resizeFooter : styles.footer}>{footer}</p>
    ) : null;

    return (
        <section className={styles.shell} aria-label={ariaLabel ?? title}>
            <div className={resizable ? `${styles.header} ${styles.resizeHeader}` : styles.header}>
                <h3 className={styles.title}>{title}</h3>
                {hint ? <p className={styles.hint}>{hint}</p> : null}
                {resizable ? controlsNode : null}
            </div>
            {resizable ? null : controlsNode}
            <div className={resizable ? `${styles.body} ${styles.resizeBody}` : styles.body}>
                {children}
                {resizable ? footerNode : null}
            </div>
            {resizable ? null : footerNode}
        </section>
    );
}

type RangeControlProps = {
    label: string;
    min: number;
    max: number;
    step?: number;
    value: number;
    unit?: string;
    disabled?: boolean;
    onChange: (value: number) => void;
};

export function RangeControl({
    label,
    min,
    max,
    step = 1,
    value,
    unit = '',
    disabled,
    onChange,
}: RangeControlProps): ReactNode {
    return (
        <label className={styles.control}>
            <span className={styles.controlLabel}>{label}</span>
            <div className={styles.controlRow}>
                <input
                    className={styles.range}
                    type="range"
                    min={min}
                    max={max}
                    step={step}
                    value={value}
                    disabled={disabled}
                    onChange={(event) => onChange(Number(event.target.value))}
                />
                <span className={styles.value}>{value}{unit}</span>
            </div>
        </label>
    );
}

type SelectControlProps<T extends string> = {
    label: string;
    value: T;
    options: readonly (T | {value: T; label: string})[];
    disabled?: boolean;
    onChange: (value: T) => void;
};

export function SelectControl<T extends string>({
    label,
    value,
    options,
    disabled,
    onChange,
}: SelectControlProps<T>): ReactNode {
    return (
        <label className={styles.control}>
            <span className={styles.controlLabel}>{label}</span>
            <select
                className={styles.select}
                value={value}
                disabled={disabled}
                onChange={(event) => onChange(event.target.value as T)}
            >
                {options.map((option) => {
                    const {value: optionValue, label: optionLabel} = typeof option === 'string'
                        ? {value: option, label: option}
                        : option;
                    return <option key={optionValue} value={optionValue}>{optionLabel}</option>;
                })}
            </select>
        </label>
    );
}

// ------------------------------------------------------------------
// Resizable shell
// ------------------------------------------------------------------

type RenderPanel = (content: ReactNode, className?: string) => ReactNode;

type ResizableDemoShellProps = Omit<DemoShellProps, 'controls' | 'children' | 'resizable'> & {
    initialWidth: number;
    minWidth?: number;
    maxWidth?: number;
    sliderLabel?: string;
    lockedPanel?: boolean;
    children: ReactNode | ((renderPanel: RenderPanel) => ReactNode);
};

function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}

export function ResizableDemoShell({
    title,
    ariaLabel,
    hint = 'Drag the right edge of the panel, or use the slider.',
    initialWidth,
    minWidth = 180,
    maxWidth = 720,
    sliderLabel = 'Width',
    lockedPanel = false,
    children,
    footer,
}: ResizableDemoShellProps): ReactNode {
    const panelRef = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(initialWidth);
    // Width the two-column grid actually offers; the slider must not claim
    // more than the panel can occupy.
    const [slotMax, setSlotMax] = useState(maxWidth);

    // Width at pointerdown, so a click that never dragged is not mistaken for
    // a resize (the rendered width is clamped to the slot).
    const pointerStartWidth = useRef<number | null>(null);
    // Armed window listener teardown; must run on unmount if the user leaves
    // mid-drag, otherwise pointerup fires setState on a detached tree.
    const disarmWidthSync = useRef<(() => void) | null>(null);

    const syncWidthFromPanel = () => {
        const panel = panelRef.current;
        if (!panel) {
            return;
        }
        const observed = Math.round(panel.getBoundingClientRect().width);
        const start = pointerStartWidth.current;
        pointerStartWidth.current = null;
        // No armed press (a pointerup that did not start on the panel) or an
        // unchanged width is not a resize.
        if (start === null || observed === start || !Number.isFinite(observed)) {
            return;
        }
        setWidth(clamp(observed, minWidth, maxWidth));
    };

    // The inline max-width stops a native drag at the cap, so the release can
    // land outside the panel; listen on the window or the width state stays
    // stale while the panel renders the clamped width. This is the only sync
    // path: a second handler on the panel would clear the snapshot first and
    // re-apply the clamped width on the same release.
    const armWidthSync = () => {
        disarmWidthSync.current?.();
        pointerStartWidth.current = panelRef.current
            ? Math.round(panelRef.current.getBoundingClientRect().width)
            : null;
        const done = () => {
            window.removeEventListener('pointerup', done);
            window.removeEventListener('pointercancel', done);
            if (disarmWidthSync.current === done) {
                disarmWidthSync.current = null;
            }
            syncWidthFromPanel();
        };
        disarmWidthSync.current = done;
        window.addEventListener('pointerup', done);
        window.addEventListener('pointercancel', done);
    };

    useEffect(() => {
        const panel = panelRef.current;
        if (!panel || typeof ResizeObserver === 'undefined') {
            return undefined;
        }
        const column = panel.parentElement ?? panel;

        const updateSlot = () => {
            const style = window.getComputedStyle(column);
            const available = Math.floor(
                column.clientWidth
                - parseFloat(style.paddingLeft || '0')
                - parseFloat(style.paddingRight || '0'),
            );
            if (!Number.isFinite(available) || available <= 0) {
                return;
            }
            setSlotMax(clamp(available, minWidth, maxWidth));
        };

        updateSlot();
        const observer = new ResizeObserver(updateSlot);
        observer.observe(column);
        return () => {
            observer.disconnect();
            // Drop armed window listeners without syncing width into an
            // unmounted tree (pointerStartWidth cleared so sync is a no-op).
            pointerStartWidth.current = null;
            disarmWidthSync.current?.();
            disarmWidthSync.current = null;
        };
    }, [minWidth, maxWidth]);

    const visibleWidth = Math.min(width, slotMax);
    const panelClassName = lockedPanel
        ? `${styles.panel} ${styles.panelLocked}`
        : styles.panel;

    const renderPanel: RenderPanel = (content, className) => (
        <div
            ref={panelRef}
            className={className ? `${panelClassName} ${className}` : panelClassName}
            style={{
                width: `${visibleWidth}px`,
                minWidth: `${minWidth}px`,
                // Bound the native resize handle too; JS clamping on pointer-up alone
                // lets the panel grow past the cap and jump back.
                maxWidth: `min(100%, ${maxWidth}px)`,
            }}
            onPointerDown={lockedPanel ? undefined : armWidthSync}
        >
            {content}
        </div>
    );

    return (
        <DemoShell
            resizable
            title={title}
            ariaLabel={ariaLabel}
            hint={hint}
            footer={footer}
            controls={
                <>
                    <label className={styles.sliderLabel}>
                        {sliderLabel}
                        <input
                            className={styles.slider}
                            type="range"
                            min={minWidth}
                            max={slotMax}
                            step={1}
                            value={visibleWidth}
                            onChange={(event) => {
                                const next = Math.min(Number(event.target.value), slotMax);
                                setWidth(next);
                                // Native resize mutates the inline width; write it back so the
                                // slider always reclaims control even before React commits.
                                if (panelRef.current) {
                                    panelRef.current.style.width = `${next}px`;
                                }
                            }}
                        />
                    </label>
                    <span className={styles.widthBadge}>{visibleWidth}px</span>
                </>
            }
        >
            {typeof children === 'function'
                ? children(renderPanel)
                : renderPanel(children)}
        </DemoShell>
    );
}

export {styles as demoShellStyles};
