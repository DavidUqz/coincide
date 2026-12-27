import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_PARTICIPANTS } from '../../src/js/core/participants.js';
import {
  canMerge,
  hasSameContent,
  mergeParticipants,
  nextUpdatedAt,
} from '../../src/js/core/merge.js';
import { createEvent } from '../../src/js/core/time.js';
import { buildEvent } from '../helpers/generators.js';
import { slotsFromPattern } from '../helpers/patterns.js';
import { mulberry32, randomInt, randomItem } from '../helpers/random.js';

const event = buildEvent({ days: 1, slotsPerDay: 4, minSlots: 1, minAttendees: 1 });
const person = (id, updatedAt, pattern = '....', name = id) => ({
  id,
  updatedAt,
  name,
  slots: slotsFromPattern(pattern),
});

describe('canMerge', () => {
  const meeting = { key: '0000000a', event };

  it('accepts two copies of the same meeting', () => {
    assert.equal(canMerge(meeting, { key: '0000000a', event: createEvent(event) }), true);
  });

  it('rejects another meeting, and the same key with other settings', () => {
    assert.equal(canMerge(meeting, { ...meeting, key: '0000000b' }), false);
    const [start] = event.dayStarts;
    const differences = [
      { title: 'Other' },
      { slotsPerDay: 5 },
      { minSlots: 2 },
      { minAttendees: 2 },
      { dayStarts: [start + 60_000] },
      { dayStarts: [start, start + 24 * 60 * 60_000] },
    ];
    for (const difference of differences) {
      const other = { ...meeting, event: createEvent({ ...event, ...difference }) };
      assert.equal(canMerge(meeting, other), false, JSON.stringify(difference));
      assert.equal(canMerge(other, meeting), false, JSON.stringify(difference));
    }
  });
});

describe('mergeParticipants', () => {
  it('keeps everybody, and the last version of each one', () => {
    const ours = [person('a', 10, '##..'), person('b', 20, '#...')];
    const theirs = [person('b', 25, '..##'), person('a', 5, '....'), person('c', 1, '####')];
    assert.deepEqual(mergeParticipants(ours, theirs), [ours[0], theirs[0], theirs[2]]);
  });

  it('chooses the same winner in both sides when two versions are from the same second', () => {
    const [one, two] = [person('a', 10, '##..'), person('a', 10, '#.##')];
    assert.deepEqual(mergeParticipants([one], [two]), mergeParticipants([two], [one]));
    const [ana, anna] = [person('a', 10, '....', 'Ana'), person('a', 10, '....', 'Anna')];
    assert.deepEqual(mergeParticipants([ana], [anna]), mergeParticipants([anna], [ana]));
  });

  it('refuses to join more people than a link can carry', () => {
    const crowd = (prefix, count) =>
      Array.from({ length: count }, (_, i) => person(`${prefix}${i}`, 1));
    const half = MAX_PARTICIPANTS / 2;
    assert.equal(mergeParticipants(crowd('a', half), crowd('b', half)).length, MAX_PARTICIPANTS);
    assert.throws(() => mergeParticipants(crowd('a', half), crowd('b', half + 1)), RangeError);
  });

  /** Few ids, times and patterns, so that copies share people and there are many ties. */
  function randomCopy(rng) {
    return ['a', 'b', 'c', 'd']
      .filter(() => rng() < 0.6)
      .map((id) => {
        const pattern = randomItem(rng, ['....', '#...', '##..', '####']);
        return person(id, randomInt(rng, 1, 3), pattern, randomItem(rng, ['Ana', 'Anna']));
      });
  }

  it('gives the same result whatever the order, the grouping and the repetitions', () => {
    for (let seed = 0; seed < 2000; seed++) {
      const rng = mulberry32(seed);
      const [a, b, c] = [randomCopy(rng), randomCopy(rng), randomCopy(rng)];
      const ab = mergeParticipants(a, b);
      assert.deepEqual(mergeParticipants(b, a), ab, `commutative, seed ${seed}`);
      assert.deepEqual(
        mergeParticipants(ab, c),
        mergeParticipants(a, mergeParticipants(b, c)),
        `associative, seed ${seed}`,
      );
      assert.deepEqual(mergeParticipants(ab, b), ab, `idempotent, seed ${seed}`);
    }
  });
});

describe('nextUpdatedAt', () => {
  it('is the current time', () => {
    assert.equal(nextUpdatedAt(100), 100);
    assert.equal(nextUpdatedAt(100, 90), 100);
  });

  it('is always later than the previous version, even if the clock is late', () => {
    assert.equal(nextUpdatedAt(100, 100), 101);
    assert.equal(nextUpdatedAt(100, 5000), 5001);
  });

  it('never leaves the 32 bits of the link, whatever the previous version says', () => {
    assert.equal(nextUpdatedAt(100, 0xffffffff), 0xffffffff);
  });
});

describe('hasSameContent', () => {
  it('compares the name and the hours, but not the time', () => {
    const ana = person('a', 1, '##..', 'Ana');
    assert.equal(hasSameContent(ana, { ...ana, updatedAt: 2 }), true);
    assert.equal(hasSameContent(ana, { ...ana, name: 'Anna' }), false);
    assert.equal(hasSameContent(ana, person('a', 1, '#...', 'Ana')), false);
  });
});
