#!/usr/bin/env node
// Guards the demo colour contract against WCAG AA for accent fills and text
// tokens, and bans custom accent tokens used as `color:` in demo / app CSS
// modules. Accent values are read from src/css/custom.css.
import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const AA_NORMAL_TEXT = 4.5;
const root = fileURLToPath(new URL('../', import.meta.url));

const css = readFileSync(join(root, 'src/css/custom.css'), 'utf8');
const darkStart = css.indexOf("html[data-theme='dark']");
const parseTokens = (block) =>
    Object.fromEntries(
        [...block.matchAll(/--custom-(accent|text)-([a-z]+):\s*(#[0-9a-f]{6})/gi)].map(
            ([, group, name, value]) => [`${group}-${name}`.toLowerCase(), value.toLowerCase()],
        ),
    );

const lightTokens = parseTokens(css.slice(0, darkStart === -1 ? undefined : darkStart));
const darkTokens = parseTokens(darkStart === -1 ? '' : css.slice(darkStart));

const hexToRgb = (hex) => {
    const h = hex.replace('#', '');
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
};

const relLuminance = ([r, g, b]) => {
    const lin = [r, g, b].map((c) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
};

const contrast = (a, b) => {
    const [l1, l2] = [relLuminance(hexToRgb(a)), relLuminance(hexToRgb(b))].sort(
        (x, y) => y - x,
    );
    return (l1 + 0.05) / (l2 + 0.05);
};

// Foreground used for each accent fill in the demos per theme.
const accentPairs = {
    light: {
        'accent-red': '#ffffff',
        'accent-green': '#000000',
        'accent-purple': '#ffffff',
        'accent-amber': '#111111',
    },
    dark: {
        'accent-red': '#111111',
        'accent-green': '#111111',
        'accent-purple': '#111111',
        'accent-amber': '#111111',
    },
};

const surfaces = {
    light: {bg: '#ffffff'},
    dark: {bg: '#1b1b1b'},
};

const failures = [];

for (const [mode, tokens] of [
    ['light', lightTokens],
    ['dark', darkTokens],
]) {
    const s = surfaces[mode];
    for (const [token, foreground] of Object.entries(accentPairs[mode])) {
        const color = tokens[token];
        if (!color) {
            failures.push(`missing --custom-${token} in ${mode}`);
            continue;
        }
        const ratio = contrast(color, foreground);
        if (ratio < AA_NORMAL_TEXT) {
            failures.push(
                `${mode} --custom-${token} on ${foreground}: ${ratio.toFixed(2)}:1 < ${AA_NORMAL_TEXT}`,
            );
        }
    }
    for (const token of ['text-positive', 'text-negative']) {
        const color = tokens[token];
        if (!color) {
            failures.push(`missing --custom-${token} in ${mode}`);
            continue;
        }
        const ratio = contrast(color, s.bg);
        if (ratio < AA_NORMAL_TEXT) {
            failures.push(
                `${mode} --custom-${token} on bg: ${ratio.toFixed(2)}:1 < ${AA_NORMAL_TEXT}`,
            );
        }
    }
}

const walkCss = (dir) =>
    readdirSync(dir, {withFileTypes: true}).flatMap((entry) => {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) return walkCss(full);
        return entry.isFile() && entry.name.endsWith('.module.css') ? [full] : [];
    });

for (const dir of ['src/demos', 'src/apps']) {
    for (const file of walkCss(join(root, dir))) {
        const text = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
        for (const match of text.matchAll(/(?:^|[;{\s])color\s*:\s*([^;}]+)/g)) {
            if (/var\(--custom-accent-/.test(match[1])) {
                failures.push(
                    `${file.slice(root.length)} uses an accent fill as text colour: color: ${match[1].trim()}`,
                );
            }
        }
    }
}

if (failures.length) {
    console.error('Demo contrast check failed:\n' + failures.map((f) => `  - ${f}`).join('\n'));
    process.exit(1);
}

console.log('Demo contrast check passed.');
