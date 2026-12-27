/** Writes in index.html the preload of every module of the app: `npm run preload` */

import { readFile, writeFile } from 'node:fs/promises';
import { appModules, preloadTags } from './module-graph.js';

const page = new URL('../src/index.html', import.meta.url);
const tags = preloadTags(await appModules());
const html = await readFile(page, 'utf8');
const block = /( *<!-- preload: .*? -->\n)(?: *<link rel="modulepreload"[^>]*>\n)*/;
if (!block.test(html)) throw new Error('index.html has no "<!-- preload: … -->" comment');

await writeFile(
  page,
  html.replace(block, (_, comment) => comment + tags.map((tag) => `    ${tag}\n`).join('')),
);
console.log(`${tags.length} modules`);
