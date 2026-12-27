/**
 * Checks that the real holiday API still behaves as the app expects: `npm run check:holidays`
 *
 * The tests use a stored answer, so they cannot notice that the API has changed. This does, and
 * the workflow .github/workflows/holiday-api.yml runs it every week.
 */

import { parseHolidays } from '../src/js/core/holidays.js';
import { legalHolidays } from '../tests/helpers/holidays.js';

const ORIGIN = 'https://daviduqz.github.io'; // browsers send it, and the API has to allow it
const thisYear = new Date().getUTCFullYear();
const args = process.argv.slice(2).map(Number);
const years = args.length > 0 ? args : [thisYear, thisYear + 1];
let hasFailed = false;

for (const year of years) {
  const url = `https://nagerholidays.com/api/v4/Holidays/MX/${year}`;
  const start = performance.now();
  const response = await fetch(url, { headers: { Origin: ORIGIN } });
  const text = await response.text();
  const milliseconds = Math.round(performance.now() - start);

  console.log(`\n${url}`);
  console.log(`HTTP ${response.status}, ${text.length} characters, ${milliseconds} ms`);
  for (const name of ['access-control-allow-origin', 'cache-control', 'content-type']) {
    console.log(`${name}: ${response.headers.get(name)}`);
  }
  console.log(text);

  const allowed = response.headers.get('access-control-allow-origin');
  check(response.ok, 'the request works');
  check(allowed === '*' || allowed === ORIGIN, 'a browser may read the answer (CORS)');

  const received = parseHolidays(JSON.parse(text)).map(({ date }) => date);
  const expected = legalHolidays(year).map(({ date }) => date);
  check(
    received.toSorted().join() === expected.toSorted().join(),
    `the dates are the ones of the law (received ${received.join()}, expected ${expected.join()})`,
  );
}

if (hasFailed) process.exitCode = 1;

function check(isRight, description) {
  console.log(`${isRight ? 'ok  ' : 'FAIL'} ${description}`);
  if (!isRight) hasFailed = true;
}
