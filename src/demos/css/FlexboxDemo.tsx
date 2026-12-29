import type {CSSProperties, ReactNode} from 'react';
import {useState} from 'react';

import DemoShell, {demoShellStyles as shell, RangeControl, SelectControl} from '../DemoShell';
import styles from './FlexboxDemo.module.css';

const DIRECTIONS = ['row', 'row-reverse', 'column', 'column-reverse'] as const;
const JUSTIFY = ['flex-start', 'center', 'flex-end', 'space-between', 'space-around', 'space-evenly'] as const;
const ALIGN = ['stretch', 'flex-start', 'center', 'flex-end', 'baseline'] as const;
const WRAP = ['nowrap', 'wrap', 'wrap-reverse'] as const;

export default function FlexboxDemo(): ReactNode {
    const [direction, setDirection] = useState<(typeof DIRECTIONS)[number]>('row');
    const [justify, setJustify] = useState<(typeof JUSTIFY)[number]>('flex-start');
    const [align, setAlign] = useState<(typeof ALIGN)[number]>('stretch');
    const [wrap, setWrap] = useState<(typeof WRAP)[number]>('nowrap');
    const [gap, setGap] = useState(12);
    const [growSecond, setGrowSecond] = useState(false);

    const containerStyle = {
        flexDirection: direction,
        justifyContent: justify,
        alignItems: align,
        flexWrap: wrap,
        gap: `${gap}px`,
    } as CSSProperties;

    return (
        <DemoShell
            title="Flexbox playground"
            hint="Change container properties and watch the items rearrange on the main and cross axes."
            footer="Item 2 can optionally take flex-grow: 1 so it absorbs free space along the main axis."
            controls={
                <>
                    <SelectControl
                            label="flex-direction"
                            value={direction}
                            options={DIRECTIONS}
                            onChange={setDirection}
                        />
                    <SelectControl
                            label="justify-content"
                            value={justify}
                            options={JUSTIFY}
                            onChange={setJustify}
                        />
                    <SelectControl
                            label="align-items"
                            value={align}
                            options={ALIGN}
                            onChange={setAlign}
                        />
                    <SelectControl
                            label="flex-wrap"
                            value={wrap}
                            options={WRAP}
                            onChange={setWrap}
                        />
                    <RangeControl
                            label="gap"
                            min={0}
                            max={40}
                            value={gap}
                            unit="px"
                            onChange={setGap}
                        />
                    <label className={`${shell.control} ${shell.checkboxLabel}`}>
                        <input
                            type="checkbox"
                            checked={growSecond}
                            onChange={(event) => setGrowSecond(event.target.checked)}
                        />
                        flex-grow on item 2
                    </label>
                </>
            }
        >
            <div
                className={styles.container}
                style={containerStyle}
                data-direction={direction}
                data-wrap={wrap}
                // The stage scrolls in nowrap; focusable so Safari can reach it.
                tabIndex={0}
            >
                <div className={styles.item}>1</div>
                <div className={`${styles.item} ${styles.itemTall}`} style={{flexGrow: growSecond ? 1 : 0}}>
                    2
                </div>
                <div className={styles.item}>3</div>
                <div className={`${styles.item} ${styles.itemWide}`}>4</div>
            </div>
        </DemoShell>
    );
}
