import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { appModules, preloadTags } from '../../scripts/module-graph.js';

const html = await readFile(new URL('../../src/index.html', import.meta.url), 'utf8');

describe('preload', () => {
  it('asks for every module of the app and nothing else', async () => {
    const written = html.match(/<link rel="modulepreload"[^>]*>/g);
    assert.deepEqual(written, preloadTags(await appModules()), 'run: npm run preload');
  });

  it('leaves out what only the tests use', async () => {
    const modules = await appModules();
    assert.ok(modules.includes('js/core/scheduler.js'));
    assert.ok(!modules.includes('js/core/bruteforce.js'));
  });
});
