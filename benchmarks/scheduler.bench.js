/**
 * How much faster are prefix sums than brute force, and when?
 *
 *   npm run bench          full run, about one minute
 *   npm run bench:quick    tiny sizes, only checks that the benchmark still works
 *
 * Method and results: docs/benchmarks.md
 */

import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { findBestBlocksBruteForce } from '../src/js/core/bruteforce.js';
import { findBestBlocks } from '../src/js/core/scheduler.js';
import { PROFILES, buildEvent, buildParticipants } from '../tests/helpers/generators.js';
import { mulberry32 } from '../tests/helpers/random.js';
import { environment, markdownTable, measure, sinkValue } from './measure.js';

const QUICK = process.argv.includes('--quick');
const OPTIONS = QUICK ? { warmupMs: 5, minSampleMs: 1, samples: 3 } : {};
const SEED = 2026;

/**
 * Slots read per participant by each algorithm, when everybody is always free. Both validate the
 * S slots first. Then brute force reads D slots in each of the W windows, while prefix sums read
 * the S slots once more and two sums per window.
 */
function predictedSpeedup({ days, slotsPerDay, minSlots }) {
  const S = days * slotsPerDay;
  const W = days * (slotsPerDay - minSlots + 1);
  return (S + W * minSlots) / (S + S + 2 * W);
}

function compare({ people, profile, ...shape }) {
  const event = buildEvent({ ...shape, minAttendees: 2 });
  const slotCount = shape.days * shape.slotsPerDay;
  const participants = buildParticipants(mulberry32(SEED), people, slotCount, profile);

  // Timing two functions that do not compute the same thing would be meaningless.
  assert.deepEqual(
    findBestBlocks(event, participants),
    findBestBlocksBruteForce(event, participants),
  );

  const brute = measure(() => findBestBlocksBruteForce(event, participants), OPTIONS);
  const fast = measure(() => findBestBlocks(event, participants), OPTIONS);
  return {
    people,
    profile,
    ...shape,
    bruteMs: brute.medianMs,
    fastMs: fast.medianMs,
    speedup: brute.medianMs / fast.medianMs,
    predicted: predictedSpeedup(shape),
  };
}

const ms = (value) => value.toPrecision(3);
const times = (value) => `${value.toFixed(2)}×`;

/** Doubling experiment: if the time is linear in P, doubling P doubles the time. */
function doublingPeople() {
  const sizes = QUICK ? [10, 20] : [250, 500, 1000, 2000, 4000, 8000];
  const shape = { days: 14, slotsPerDay: 48, minSlots: 8, profile: 'all-free' };
  const results = sizes.map((people) => compare({ people, ...shape }));
  const ratio = (key, i) => (i === 0 ? '–' : times(results[i][key] / results[i - 1][key]));

  console.log('\n## Doubling the number of people (14 days × 48 slots, D = 8, all free)\n');
  console.log(
    markdownTable(
      ['People', 'Brute force (ms)', 'T(2P)/T(P)', 'Prefix sums (ms)', 'T(2P)/T(P)'],
      results.map((r, i) => [
        r.people,
        ms(r.bruteMs),
        ratio('bruteMs', i),
        ms(r.fastMs),
        ratio('fastMs', i),
      ]),
    ),
  );
  return results;
}

/** The length of the meeting is the variable that separates both algorithms. */
function changingLength() {
  const lengths = QUICK ? [1, 48] : [1, 2, 4, 8, 16, 32, 48];
  const shape = { people: QUICK ? 10 : 1000, days: 14, slotsPerDay: 48 };
  const results = lengths.flatMap((minSlots) =>
    PROFILES.map((profile) => compare({ ...shape, minSlots, profile })),
  );
  const speedup = (minSlots, profile) =>
    results.find((r) => r.minSlots === minSlots && r.profile === profile);

  console.log(`\n## Speedup by meeting length (${shape.people} people, 14 days × 48 slots)\n`);
  console.log(
    markdownTable(
      ['D (slots)', 'Model (all free)', 'All free', 'Blocky', 'Uniform'],
      lengths.map((D) => [
        D,
        times(speedup(D, 'all-free').predicted),
        times(speedup(D, 'all-free').speedup),
        times(speedup(D, 'blocky').speedup),
        times(speedup(D, 'uniform').speedup),
      ]),
    ),
  );
  return results;
}

/** What the app really does: a few people and short meetings. */
function realSize() {
  const shape = { people: 20, days: 14, slotsPerDay: 28, profile: 'blocky' };
  const results = [2, 4].map((minSlots) => compare({ ...shape, minSlots }));

  console.log('\n## The size of the real product (20 people, 14 days × 28 slots, blocky)\n');
  console.log(
    markdownTable(
      ['D (slots)', 'Brute force (ms)', 'Prefix sums (ms)', 'Speedup'],
      results.map((r) => [r.minSlots, ms(r.bruteMs), ms(r.fastMs), times(r.speedup)]),
    ),
  );
  return results;
}

/**
 * Brute force visits memory window by window, jumping from one person to the next. This runs the
 * same checks in both orders: any difference comes from how memory is read, not from the work.
 */
function loopOrder() {
  const [slotsPerDay, minSlots, slotCount] = [48, 8, 14 * 48];
  const starts = Array.from({ length: slotCount }, (_, s) => s).filter(
    (s) => (s % slotsPerDay) + minSlots <= slotsPerDay,
  );
  const isFree = (slots, start) => {
    for (let s = start; s < start + minSlots; s++) if (slots[s] === 0) return 0;
    return 1;
  };

  const results = (QUICK ? [10] : [1000, 2000, 4000, 8000]).map((people) => {
    const schedules = buildParticipants(mulberry32(SEED), people, slotCount, 'all-free').map(
      ({ slots }) => slots,
    );
    const byWindow = () => {
      let length = 0;
      for (const start of starts) for (const slots of schedules) length += isFree(slots, start);
      return { length };
    };
    const byPerson = () => {
      let length = 0;
      for (const slots of schedules) for (const start of starts) length += isFree(slots, start);
      return { length };
    };
    const perCheck = (fn) => (measure(fn, OPTIONS).medianMs * 1e6) / (people * starts.length);
    return { people, byWindowNs: perCheck(byWindow), byPersonNs: perCheck(byPerson) };
  });

  console.log('\n## Same checks, different loop order (D = 8, all free)\n');
  console.log(
    markdownTable(
      ['People', 'Window by window (ns per check)', 'Person by person (ns per check)'],
      results.map((r) => [r.people, r.byWindowNs.toFixed(1), r.byPersonNs.toFixed(1)]),
    ),
  );
  return results;
}

const env = environment();

// The first case of a process takes twice as long, even after its own warm-up. Throw one away.
compare({ people: 200, days: 14, slotsPerDay: 48, minSlots: 8, profile: 'all-free' });

console.log(
  Object.entries(env)
    .map(([key, value]) => `${key}: ${value}`)
    .join('\n'),
);

const report = {
  environment: env,
  seed: SEED,
  doublingPeople: doublingPeople(),
  changingLength: changingLength(),
  realSize: realSize(),
  loopOrder: loopOrder(),
};
console.log(`\n(sink: ${sinkValue()})`);

if (!QUICK) {
  const folder = new URL('./out/', import.meta.url);
  await mkdir(folder, { recursive: true });
  const file = new URL(`scheduler-${env.date}.json`, folder);
  await writeFile(file, `${JSON.stringify(report, null, 2)}\n`);
  console.log(`Saved ${file.pathname}`);
}
