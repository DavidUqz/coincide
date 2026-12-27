import { readFile } from 'node:fs/promises';

const SRC = new URL('../src/', import.meta.url);

/**
 * The modules that the app needs, in the order in which a browser discovers them: main.js, the
 * ones it imports, the ones those import… A file that only the tests use is not in the list.
 *
 * @returns {Promise<string[]>} paths relative to src/, such as 'js/ui/grid.js'
 */
export async function appModules() {
  const found = ['js/main.js'];
  for (const path of found) {
    const url = new URL(path, SRC);
    const code = await readFile(url, 'utf8');
    for (const [, specifier] of code.matchAll(/^(?:import|export)\b[^;]*?from '(\.[^']+)';/gms)) {
      const imported = new URL(specifier, url).href.slice(SRC.href.length);
      if (!found.includes(imported)) found.push(imported);
    }
  }
  return found;
}

/** The tags that index.html needs to ask for all of them at once. See docs/adr/0011. */
export function preloadTags(modules) {
  return modules
    .filter((path) => path !== 'js/main.js') // it already has its own tag
    .map((path) => `<link rel="modulepreload" href="${path}" fetchpriority="low" />`);
}
