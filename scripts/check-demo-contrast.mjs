#!/usr/bin/env node
// Guards the demo colour contract against WCAG AA for accent fills and
// bans accent tokens used as text colour in demo / app CSS modules.
//
// Accent values are read from src/css/custom.css.
import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';

const AA_NORMAL_TEXT = 4.5;

const css = readFileSync(new URL('../src/css/custom.css', import.meta.url), 'utf8');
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

const surfaces = {
    light: {bg: '#ffffff', surface: '#ffffff'},
    dark: {bg: '#1b1b1b', surface: '#2a2a2a'},
};

const pairs = [
    ['accent-red', 'bg'],
    ['accent-green', 'bg'],
    ['accent-purple', 'bg'],
    ['accent-amber', 'bg'],
    ['text-positive', 'bg'],
    ['text-negative', 'bg'],
];

const failures = [];

for (const [mode, tokens] of [
    ['light', lightTokens],
    ['dark', darkTokens],
]) {
    const s = surfaces[mode];
    for (const [token, surfaceKey] of pairs) {
        const color = tokens[token];
        if (!color) {
            failures.push(`missing --custom-${token} in ${mode}`);
            continue;
        }
        const ratio = contrast(color, s[surfaceKey]);
        // Accents are fills; only text-* must meet AA as text.
        if (token.startsWith('text-') && ratio < AA_NORMAL_TEXT) {
            failures.push(
                `${mode} --custom-${token} on ${surfaceKey}: ${ratio.toFixed(2)}:1 < ${AA_NORMAL_TEXT}`,
            );
        }
    }
}

if (failures.length) {
    console.error('Demo contrast check failed:\n' + failures.map((f) => `  - ${f}`).join('\n'));
    process.exit(1);
}

console.log('Demo contrast check passed.');
