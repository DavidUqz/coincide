/**
 * How long the links are, and how long they would be with JSON. `npm run link-size`
 *
 * All the alternatives carry the same information. JSON gets a fair chance: short keys, and the
 * availability as ranges of slots instead of a list of zeros and ones.
 */

import { deflateRawSync } from 'node:zlib';
import { encodeDocument, toFragment } from '../src/js/core/encoding.js';
import { MAX_DAYS, MAX_SLOTS_PER_DAY, createEvent, totalSlots } from '../src/js/core/time.js';
import { findRuns } from '../src/js/ui/runs.js';
import { mulberry32, randomInt } from '../tests/helpers/random.js';

const DAY = 24 * 60 * 60 * 1000;
const PEOPLE = [1, 3, 5, 10, 20, 30];
const NAMES = ['Ana', 'Beto', 'Camila', 'Daniel Ortiz', 'Eli', 'Fernanda', 'Gael', 'Hugo Díaz'];

const EVENTS = {
  'One week, from 8:00 to 22:00': { days: 7, slotsPerDay: 28 },
  'The largest event, 14 days of 24 hours': { days: MAX_DAYS, slotsPerDay: MAX_SLOTS_PER_DAY },
};

const compress = (data) => deflateRawSync(data, { level: 9 });

const kinds = {
  Binary: toFragment,
  'Binary, compressed (deflate)': (document) => encodeText(compress(encodeDocument(document))),
  JSON: (document) => encodeText(Buffer.from(toJson(document))),
  'JSON, compressed (deflate)': (document) => encodeText(compress(toJson(document))),
};

for (const [title, size] of Object.entries(EVENTS)) {
  console.log(`### ${title}\n`);
  const headers = PEOPLE.map((n) => (n === 1 ? '1 person' : `${n} people`));
  console.log(`| Characters of the fragment | ${headers.join(' | ')} |`);
  console.log(`| --- | ${PEOPLE.map(() => '---:').join(' | ')} |`);
  for (const [name, encode] of Object.entries(kinds)) {
    const lengths = PEOPLE.map((people) => encode(typicalDocument({ ...size, people })).length);
    console.log(`| ${name} | ${lengths.map((n) => n.toLocaleString('en')).join(' | ')} |`);
  }
  console.log();
}

/** Most days, each person is free in one or two blocks of 1 to 5 hours. */
function typicalDocument({ days, slotsPerDay, people }) {
  const rng = mulberry32(people);
  const event = createEvent({
    title: 'Revisión del proyecto final',
    dayStarts: Array.from({ length: days }, (_, day) => Date.UTC(2026, 10, 16, 14, 0) + day * DAY),
    slotsPerDay,
    minSlots: 2,
    minAttendees: 2,
  });
  const participants = Array.from({ length: people }, (_, i) => {
    const slots = new Uint8Array(totalSlots(event));
    for (let day = 0; day < days; day++) {
      for (let block = randomInt(rng, 0, 2); block > 0; block--) {
        const length = randomInt(rng, 2, 10);
        const start = day * slotsPerDay + randomInt(rng, 0, slotsPerDay - length);
        slots.fill(1, start, start + length);
      }
    }
    return {
      id: randomHex(rng),
      name: NAMES[i % NAMES.length],
      updatedAt: 1_795_000_000 + randomInt(rng, 0, 100_000),
      slots,
    };
  });
  return { key: randomHex(rng), event, participants };
}

function toJson({ key, event, participants }) {
  const { title, dayStarts, slotsPerDay, minSlots, minAttendees } = event;
  const people = participants.map(({ id, updatedAt, name, slots }) => {
    const ranges = findRuns(slots, slotsPerDay).map(({ start, end }) => [start, end]);
    return { i: id, u: updatedAt, n: name, s: ranges };
  });
  const days = dayStarts.map((instant) => instant / 60_000);
  return JSON.stringify({
    k: key,
    t: title,
    d: days,
    s: slotsPerDay,
    l: minSlots,
    m: minAttendees,
    p: people,
  });
}

function encodeText(bytes) {
  return `#m=${bytes.toString('base64url')}.v1`;
}

function randomHex(rng) {
  return Math.floor(rng() * 2 ** 32)
    .toString(16)
    .padStart(8, '0');
}
