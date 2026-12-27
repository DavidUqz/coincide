/**
 * Does `<link rel="modulepreload">` pay off? `npm run loading -- https://…`
 *
 * Without it, the browser discovers the modules level by level: it needs main.js to know that
 * grid.js exists, and grid.js to know about its imports. The experiment loads the same published
 * page with three versions of its HTML, changed on the way, so the server and the network are the
 * same for all of them. The order of the runs is mixed to share out any change of the network.
 */

import { readdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { median, percentile } from '../benchmarks/measure.js';

const RUNS = 15;
const NETWORKS = {
  'Slow phone network (150 ms, 1.6 Mbps)': { latency: 150, mbps: 1.6 },
  'Without limits': null,
};
const [url] = process.argv.slice(2);
if (!url) {
  console.error('Usage: npm run loading -- https://…');
  process.exit(2);
}

const modules = readdirSync(new URL('../src/js', import.meta.url), { recursive: true })
  .filter((file) => file.endsWith('.js'))
  .map((file) => `js/${file.replaceAll('\\', '/')}`);
const tags = (attributes) =>
  modules.map((href) => `<link rel="modulepreload" href="${href}"${attributes} />`).join('\n');
const VARIANTS = {
  'No preload': '',
  Preload: tags(''),
  'Preload, low priority': tags(' fetchpriority="low"'),
};

const browser = await chromium.launch();
for (const [name, network] of Object.entries(NETWORKS)) {
  const results = Object.fromEntries(Object.keys(VARIANTS).map((variant) => [variant, []]));
  for (let run = 0; run < RUNS; run++) {
    for (const [variant, html] of Object.entries(VARIANTS)) {
      results[variant].push(await load(html, network));
    }
  }
  console.log(`\n### ${name}, median of ${RUNS} loads\n`);
  console.log('| | First paint | All the modules |\n| --- | ---: | ---: |');
  for (const [variant, samples] of Object.entries(results)) {
    const { paint, modules: end } = samples.reduce(
      (all, sample) => ({
        paint: [...all.paint, sample.paint],
        modules: [...all.modules, sample.modules],
      }),
      { paint: [], modules: [] },
    );
    console.log(`| ${variant} | ${describe(paint)} | ${describe(end)} |`);
  }
}
await browser.close();

async function load(html, network) {
  const context = await browser.newContext(); // empty cache
  const page = await context.newPage();
  await page.route(url, async (route) => {
    const response = await route.fetch();
    const original = (await response.text()).replace(/\s*<link\s+rel="modulepreload"[^>]*>/g, '');
    await route.fulfill({ response, body: original.replace('<script type="module"', `${html}$&`) });
  });
  if (network) {
    const client = await context.newCDPSession(page);
    const bytesPerSecond = (network.mbps * 1024 * 1024) / 8;
    await client.send('Network.enable');
    await client.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: network.latency,
      downloadThroughput: bytesPerSecond,
      uploadThroughput: bytesPerSecond,
    });
  }
  await page.goto(url, { waitUntil: 'networkidle' });
  const times = await page.evaluate(() => ({
    paint: performance.getEntriesByName('first-contentful-paint')[0].startTime,
    modules: Math.max(
      ...performance
        .getEntriesByType('resource')
        .filter(({ name }) => name.endsWith('.js'))
        .map(({ responseEnd }) => responseEnd),
    ),
  }));
  await context.close();
  return times;
}

/** Median, and between brackets the range of the middle half of the samples. */
function describe(values) {
  const [middle, low, high] = [median(values), percentile(values, 0.25), percentile(values, 0.75)];
  return `${Math.round(middle)} ms (${Math.round(low)}–${Math.round(high)})`;
}
