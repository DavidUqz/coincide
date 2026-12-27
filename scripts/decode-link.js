/**
 * Shows what is inside a shared link, to debug it: `npm run decode-link -- '<link>'`
 *
 * The quotes matter: without them, the shell takes "#" as the beginning of a comment.
 */

import { fromFragment } from '../src/js/core/encoding.js';
import { DecodeError } from '../src/js/core/errors.js';
import { patternFromSlots } from '../tests/helpers/patterns.js';

const [link = ''] = process.argv.slice(2);
const fragment = link.slice(link.indexOf('#'));

try {
  const document = link.includes('#') ? fromFragment(fragment) : null;
  if (document === null) {
    console.error("Usage: npm run decode-link -- 'https://…/#m=….v1'");
    process.exitCode = 2;
  } else {
    print(document, fragment.length);
  }
} catch (error) {
  if (!(error instanceof DecodeError)) throw error;
  console.error(`This link cannot be read: ${error.message}`);
  process.exitCode = 1;
}

function print({ key, event, participants }, length) {
  const { title, dayStarts, slotsPerDay, minSlots, minAttendees } = event;
  console.log(`${title} (key ${key}, ${length} characters)`);
  console.log(`${minSlots * 30} minutes or more, with ${minAttendees} people or more`);
  for (const instant of dayStarts) {
    console.log(`  ${new Date(instant).toISOString()}  ${slotsPerDay} slots`);
  }
  for (const { id, name, updatedAt, slots } of participants) {
    console.log(`\n${name} (${id}, changed on ${new Date(updatedAt * 1000).toISOString()})`);
    for (const day of patternFromSlots(slots, slotsPerDay).split('|')) console.log(`  ${day}`);
  }
}
