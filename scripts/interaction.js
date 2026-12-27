/**
 * How long the page takes to answer while somebody drags over the calendar:
 * `npm run interaction -- http://localhost:5173/`
 *
 * The duration of an event goes from the movement of the mouse until the next image is painted.
 * Below 200 ms, Google considers that a page answers well (INP). The processor is slowed down 4
 * times to resemble a phone.
 */

import { chromium } from '@playwright/test';
import { median } from '../benchmarks/measure.js';
import { toFragment } from '../src/js/core/encoding.js';
import { typicalDocument } from '../tests/helpers/generators.js';
import { mulberry32 } from '../tests/helpers/random.js';

const SLOWDOWN = 4;
const RUNS = 5;
const MEETINGS = {
  'A week, 20 people': { days: 7, slotsPerDay: 28, people: 20 },
  'The largest event, 30 people': { days: 14, slotsPerDay: 48, people: 30 },
};
const [site] = process.argv.slice(2);
if (!site) {
  console.error('Usage: npm run interaction -- http://localhost:5173/');
  process.exit(2);
}

const browser = await chromium.launch();
console.log('| | Draw the calendar | Search the options | Slowest event of a drag |');
console.log('| --- | ---: | ---: | ---: |');
for (const [name, size] of Object.entries(MEETINGS)) {
  const url = `${site}${toFragment(typicalDocument(mulberry32(1), size))}`;
  const samples = [];
  for (let run = 0; run < RUNS; run++) samples.push(await drag(url));
  const cell = (key) => `${median(samples.map((sample) => sample[key])).toFixed(1)} ms`;
  console.log(`| ${name} | ${cell('draw')} | ${cell('search')} | ${cell('slowest')} |`);
}
await browser.close();

async function drag(url) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const client = await context.newCDPSession(page);
  await client.send('Emulation.setCPUThrottlingRate', { rate: SLOWDOWN });
  await page.goto(url);
  await page.getByRole('button', { name: 'Solo quiero ver' }).click();
  await page.locator('.chip').nth(1).click(); // the first person

  await page.evaluate(() => {
    window.durations = [];
    new PerformanceObserver((list) => {
      for (const { duration } of list.getEntries()) window.durations.push(duration);
    }).observe({ type: 'event', durationThreshold: 16 });
  });
  const { x, y } = await page.locator('[data-slot="0"]').boundingBox();
  await page.mouse.move(x + 10, y + 10);
  await page.mouse.down();
  await page.mouse.move(x + 400, y + 380, { steps: 40 });
  await page.mouse.up();
  await page.waitForTimeout(500);

  const times = await page.evaluate(() => {
    const measures = (name) => performance.getEntriesByName(name).map(({ duration }) => duration);
    return {
      draw: measures('grid:build')[0],
      search: measures('results:search'),
      slowest: Math.max(0, ...window.durations),
    };
  });
  await context.close();
  return { ...times, search: median(times.search) };
}
