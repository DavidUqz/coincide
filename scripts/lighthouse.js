/**
 * Scores of Lighthouse for a published page: `npm run lighthouse -- https://…`
 *
 * One run is not enough: the same page gets different times each time. This takes the median of
 * several runs, and shows all of them to see how much they vary.
 */

import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { median } from '../benchmarks/measure.js';
import { toFragment } from '../src/js/core/encoding.js';
import { typicalDocument } from '../tests/helpers/generators.js';
import { mulberry32 } from '../tests/helpers/random.js';

const VERSION = '13.9.1'; // fixed: a new version can change how the scores are calculated
const RUNS = 5;
const CATEGORIES = ['performance', 'accessibility', 'best-practices', 'seo'];
const METRICS = [
  'first-contentful-paint',
  'largest-contentful-paint',
  'total-blocking-time',
  'cumulative-layout-shift',
];

const [site] = process.argv.slice(2);
if (!site) {
  console.error('Usage: npm run lighthouse -- https://…');
  process.exit(2);
}
const meeting = typicalDocument(mulberry32(1), { days: 7, slotsPerDay: 28, people: 20 });
const PAGES = {
  'First page': site,
  'A week with 20 people': `${site}${toFragment(meeting)}`,
};

const directory = await mkdtemp(join(tmpdir(), 'lighthouse-'));
try {
  for (const [name, url] of Object.entries(PAGES)) {
    for (const device of ['mobile', 'desktop']) {
      const reports = [];
      for (let run = 0; run < RUNS; run++) reports.push(await runLighthouse(url, device));
      print(`${name}, ${device}`, reports);
    }
  }
} finally {
  await rm(directory, { recursive: true });
}

async function runLighthouse(url, device) {
  const output = join(directory, 'report.json');
  const preset = device === 'desktop' ? ['--preset=desktop'] : [];
  execFileSync(
    'npx',
    [
      '--yes',
      `lighthouse@${VERSION}`,
      url,
      ...preset,
      '--quiet',
      '--output=json',
      `--output-path=${output}`,
      '--chrome-flags=--headless=new --no-sandbox',
    ],
    { stdio: ['ignore', 'ignore', 'inherit'] },
  );
  return JSON.parse(await readFile(output, 'utf8'));
}

function print(title, reports) {
  console.log(`\n### ${title}, ${RUNS} runs of Lighthouse ${VERSION}\n`);
  console.log('| | Median | All the runs |\n| --- | ---: | --- |');
  for (const id of CATEGORIES) {
    row(
      reports[0].categories[id].title,
      reports.map((r) => Math.round(r.categories[id].score * 100)),
    );
  }
  for (const id of METRICS) {
    const { title, numericUnit } = reports[0].audits[id];
    const unit = numericUnit === 'millisecond' ? ' ms' : '';
    const digits = numericUnit === 'millisecond' ? 0 : 3;
    row(
      title,
      reports.map((r) => Number(r.audits[id].numericValue.toFixed(digits))),
      unit,
    );
  }
  const failed = Object.values(reports[0].audits)
    .filter(
      ({ score, scoreDisplayMode }) =>
        score !== null && score < 1 && scoreDisplayMode !== 'informative',
    )
    .map(({ id, displayValue }) => `- ${id}${displayValue ? ` (${displayValue})` : ''}`);
  console.log(`\nAudits below 100 in the first run:\n${failed.join('\n') || 'none'}`);
}

function row(title, values, unit = '') {
  console.log(`| ${title} | ${median(values)}${unit} | ${values.join(', ')} |`);
}
