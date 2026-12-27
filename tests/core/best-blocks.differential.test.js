import { it } from 'node:test';
import assert from 'node:assert/strict';
import { findBestBlocksBruteForce } from '../../src/js/core/bruteforce.js';
import { findBestBlocks } from '../../src/js/core/scheduler.js';
import { randomScenario } from '../helpers/generators.js';
import { patternFromSlots } from '../helpers/patterns.js';
import { mulberry32 } from '../helpers/random.js';

// More cases locally: DIFF_CASES=100000 npm test
const CASES = Number(process.env.DIFF_CASES ?? 5000);

/** Everything needed to turn a failing seed into a test of best-blocks.spec.test.js. */
function describeScenario({ event, participants, limit }) {
  const { slotsPerDay, minSlots, minAttendees } = event;
  const drawings = participants.map(
    (p) => `  ${p.id}: '${patternFromSlots(p.slots, slotsPerDay)}'`,
  );
  return [
    `slotsPerDay=${slotsPerDay} minSlots=${minSlots} minAttendees=${minAttendees} limit=${limit}`,
    ...drawings,
  ].join('\n');
}

it(`prefix sums agree with brute force in ${CASES} random scenarios`, () => {
  for (let seed = 1; seed <= CASES; seed++) {
    const scenario = randomScenario(mulberry32(seed));
    const { event, participants, limit } = scenario;
    assert.deepEqual(
      findBestBlocks(event, participants, { limit }),
      findBestBlocksBruteForce(event, participants, { limit }),
      `seed ${seed}\n${describeScenario(scenario)}`,
    );
  }
});
