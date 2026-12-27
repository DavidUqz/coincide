/**
 * Draws docs/img/speedup.svg from the results of the last full benchmark run.
 *
 *   npm run bench && npm run bench:chart
 */

import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';

const SERIES = [
  { profile: 'all-free', label: 'Everybody free all day', color: '#257de0' },
  { profile: 'blocky', label: 'Free in blocks', color: '#f47230' },
  { profile: 'uniform', label: 'Random slots', color: '#00b894' },
];
const TEXT = '#191919';
const MUTED = '#666666';
const GRID = '#e6e6e6';
const SURFACE = '#ffffff';

const WIDTH = 760;
const HEIGHT = 400;
const PLOT = { left: 56, right: WIDTH - 24, top: 108, bottom: HEIGHT - 56 };

const outFolder = new URL('./out/', import.meta.url);
const files = (await readdir(outFolder)).filter((name) => name.endsWith('.json')).sort();
if (files.length === 0) throw new Error('Run "npm run bench" first');
const report = JSON.parse(await readFile(new URL(files.at(-1), outFolder), 'utf8'));

const results = report.changingLength;
const lengths = [...new Set(results.map((r) => r.minSlots))];
const yMax = Math.ceil(Math.max(...results.map((r) => r.speedup)));

const x = (i) => PLOT.left + 24 + (i * (PLOT.right - PLOT.left - 48)) / (lengths.length - 1);
const y = (value) => PLOT.bottom - (value * (PLOT.bottom - PLOT.top)) / yMax;
const duration = (slots) => (slots === 1 ? '30 min' : `${slots / 2} h`);
const text = (px, py, content, attributes = '') =>
  `<text x="${px.toFixed(1)}" y="${py.toFixed(1)}" ${attributes}>${content}</text>`;

const grid = Array.from({ length: yMax + 1 }, (_, value) => [
  `<line x1="${PLOT.left}" x2="${PLOT.right}" y1="${y(value)}" y2="${y(value)}" stroke="${GRID}"/>`,
  text(PLOT.left - 10, y(value) + 4, `${value}×`, `text-anchor="end" fill="${MUTED}"`),
]).flat();

const xLabels = lengths.map((slots, i) =>
  text(x(i), PLOT.bottom + 22, duration(slots), `text-anchor="middle" fill="${MUTED}"`),
);

const breakEven = [
  `<line x1="${PLOT.left}" x2="${PLOT.right}" y1="${y(1)}" y2="${y(1)}" stroke="${MUTED}" stroke-width="1.5" stroke-dasharray="6 4"/>`,
  text(PLOT.left + 4, y(1) + 16, 'Same speed as brute force (1×)', `fill="${MUTED}"`),
];

const lines = SERIES.flatMap(({ profile, color }) => {
  const points = lengths.map((slots, i) => {
    const { speedup } = results.find((r) => r.minSlots === slots && r.profile === profile);
    return [x(i).toFixed(1), y(speedup).toFixed(1)];
  });
  return [
    `<polyline points="${points.join(' ')}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`,
    ...points.map(
      ([cx, cy]) =>
        `<circle cx="${cx}" cy="${cy}" r="4.5" fill="${color}" stroke="${SURFACE}" stroke-width="2"/>`,
    ),
  ];
});

const legend = SERIES.flatMap(({ label, color }, i) => {
  const left = PLOT.left + i * 190;
  return [
    `<line x1="${left}" x2="${left + 18}" y1="78" y2="78" stroke="${color}" stroke-width="2"/>`,
    `<circle cx="${left + 9}" cy="78" r="4" fill="${color}"/>`,
    text(left + 26, 82, label, `fill="${TEXT}"`),
  ];
});

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-labelledby="title desc" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="13">
<title id="title">Speedup of prefix sums over brute force by meeting length</title>
<desc id="desc">The exact values are in the table of docs/benchmarks.md.</desc>
<rect width="${WIDTH}" height="${HEIGHT}" rx="8" fill="${SURFACE}"/>
${text(PLOT.left, 32, 'Prefix sums compared with brute force', `font-size="17" font-weight="600" fill="${TEXT}"`)}
${text(PLOT.left, 53, `Times faster, by length of the meeting. ${results[0].people.toLocaleString('en')} synthetic people, 14 days × 48 slots.`, `fill="${MUTED}"`)}
${[...legend, ...grid, ...xLabels, ...breakEven, ...lines].join('\n')}
${text((PLOT.left + PLOT.right) / 2, HEIGHT - 12, 'Length of the meeting', `text-anchor="middle" fill="${MUTED}"`)}
</svg>
`;

const target = new URL('../docs/img/speedup.svg', import.meta.url);
await mkdir(new URL('./', target), { recursive: true });
await writeFile(target, svg);
console.log(`Saved ${target.pathname} from ${files.at(-1)}`);
