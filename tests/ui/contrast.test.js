import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

// Minimum contrast of WCAG 2.2: 4.5 for text (1.4.3) and 3 for controls and states (1.4.11).
const TEXT = 4.5;
const STATE = 3;
const PAIRS = [
  ['ink', 'paper', TEXT],
  ['ink', 'surface', TEXT],
  ['ink-soft', 'paper', TEXT],
  ['ink-soft', 'surface', TEXT],
  ['pen', 'paper', TEXT],
  ['pen', 'surface', TEXT],
  ['pen-strong', 'paper', TEXT],
  ['on-pen', 'pen', TEXT],
  ['on-pen', 'pen-strong', TEXT],
  ['red', 'paper', TEXT],
  ['red', 'surface', TEXT],
  ['on-marker', 'marker', TEXT],
  ['marker-edge', 'marker', STATE],
  ['control', 'paper', STATE],
  ['control', 'surface', STATE],
  ['on-heat-1', 'heat-1', TEXT],
  ['on-heat-2', 'heat-2', TEXT],
  ['on-heat-3', 'heat-3', TEXT],
  ['on-heat-4', 'heat-4', TEXT],
];

const css = await readFile(new URL('../../src/css/tokens.css', import.meta.url), 'utf8');
const [lightCss, darkCss] = css.split('@media (prefers-color-scheme: dark)');
const readColors = (block) =>
  Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/g)].map(([, name, hex]) => [name, hex]),
  );
const light = readColors(lightCss);
const THEMES = { light, dark: { ...light, ...readColors(darkCss) } };

/** Relative luminance, as WCAG defines it. */
function luminance(hex) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [darker, lighter] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (lighter + 0.05) / (darker + 0.05);
}

for (const [theme, colors] of Object.entries(THEMES)) {
  describe(`contrast in the ${theme} theme`, () => {
    for (const [foreground, background, minimum] of PAIRS) {
      it(`${foreground} on ${background} reaches ${minimum}:1`, () => {
        const ratio = contrast(colors[foreground], colors[background]);
        assert.ok(ratio >= minimum, `it is ${ratio.toFixed(2)}:1`);
      });
    }
  });
}
