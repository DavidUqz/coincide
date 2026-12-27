import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { findBestBlocksBruteForce } from '../../src/js/core/bruteforce.js';
import { findBestBlocks as findBestBlocksPrefixSums } from '../../src/js/core/scheduler.js';
import { createEvent } from '../../src/js/core/time.js';
import { slotsFromPattern } from '../helpers/patterns.js';

// One specification for every implementation.
const IMPLEMENTATIONS = [
  ['brute force', findBestBlocksBruteForce],
  ['prefix sums', findBestBlocksPrefixSums],
];

const DAY = 24 * 60 * 60 * 1000;
const MON_8AM = Date.UTC(2026, 10, 9, 14, 0);

function makeEvent({ days = 1, slotsPerDay = 8, minSlots = 2, minAttendees = 2 } = {}) {
  return createEvent({
    title: 'Spec',
    dayStarts: Array.from({ length: days }, (_, d) => MON_8AM + d * DAY),
    slotsPerDay,
    minSlots,
    minAttendees,
  });
}

const people = (patterns) =>
  Object.entries(patterns).map(([id, pattern]) => ({
    id,
    name: id,
    slots: slotsFromPattern(pattern),
  }));

for (const [label, findBestBlocks] of IMPLEMENTATIONS) {
  const ranges = (event, participants, options) =>
    findBestBlocks(event, participants, options).map(({ start, end }) => [start, end]);

  describe(`best blocks: ${label}`, () => {
    it('ranks by attendees, then by length, then by start (worked example)', () => {
      const participants = people({
        ana: '####..##',
        ben: '.####.##',
        cam: '..####..',
      });
      assert.deepEqual(findBestBlocks(makeEvent(), participants), [
        { start: 2, end: 4, day: 0, attendeeIds: ['ana', 'ben', 'cam'], missingIds: [] },
        { start: 1, end: 3, day: 0, attendeeIds: ['ana', 'ben'], missingIds: ['cam'] },
        { start: 3, end: 5, day: 0, attendeeIds: ['ben', 'cam'], missingIds: ['ana'] },
        { start: 6, end: 8, day: 0, attendeeIds: ['ana', 'ben'], missingIds: ['cam'] },
      ]);
    });

    it('merges consecutive windows with the same attendees into one block', () => {
      const participants = people({ ana: '######..', ben: '######..' });
      assert.deepEqual(ranges(makeEvent(), participants), [[0, 6]]);
    });

    it('splits a run where the attendees change', () => {
      const event = makeEvent({ minAttendees: 1, minSlots: 1 });
      const participants = people({ ana: '####....', ben: '..##....' });
      assert.deepEqual(ranges(event, participants), [
        [2, 4],
        [0, 2],
      ]);
    });

    it('does not merge blocks of different days, although their slots are consecutive', () => {
      const event = makeEvent({ days: 2, slotsPerDay: 4, minAttendees: 1 });
      const blocks = findBestBlocks(event, people({ ana: '..##|##..' }));
      assert.deepEqual(
        blocks.map(({ start, end, day }) => ({ start, end, day })),
        [
          { start: 2, end: 4, day: 0 },
          { start: 4, end: 6, day: 1 },
        ],
      );
    });

    it('does not offer a window that crosses from one day to the next', () => {
      const event = makeEvent({ days: 2, slotsPerDay: 4, minSlots: 3, minAttendees: 1 });
      assert.deepEqual(findBestBlocks(event, people({ ana: '..##|##..' })), []);
    });

    it('finds a block that ends with the last slot of the last day', () => {
      const event = makeEvent({ days: 2, slotsPerDay: 4, minAttendees: 1 });
      assert.deepEqual(ranges(event, people({ ana: '....|.###' })), [[5, 8]]);
    });

    it('only accepts whole days when the meeting lasts as long as the day', () => {
      const event = makeEvent({ days: 3, slotsPerDay: 4, minSlots: 4, minAttendees: 1 });
      assert.deepEqual(ranges(event, people({ ana: '####|.###|####' })), [
        [0, 4],
        [8, 12],
      ]);
    });

    it('breaks ties by length', () => {
      const event = makeEvent({ minAttendees: 1 });
      assert.deepEqual(ranges(event, people({ ana: '##..###.' })), [
        [4, 7],
        [0, 2],
      ]);
    });

    it('breaks remaining ties by start', () => {
      const event = makeEvent({ minAttendees: 1 });
      assert.deepEqual(ranges(event, people({ ana: '##.##...' })), [
        [0, 2],
        [3, 5],
      ]);
    });

    it('covers 14 whole days without overflowing any counter', () => {
      const event = makeEvent({ days: 14, slotsPerDay: 48, minSlots: 1, minAttendees: 3 });
      const free = '#'.repeat(14 * 48);
      const blocks = ranges(event, people({ ana: free, ben: free, cam: free }), { limit: 20 });
      assert.deepEqual(
        blocks,
        Array.from({ length: 14 }, (_, d) => [d * 48, (d + 1) * 48]),
      );
    });

    it('returns nothing when there is nobody, too few people or no coincidence', () => {
      const event = makeEvent();
      assert.deepEqual(findBestBlocks(event, []), []);
      assert.deepEqual(findBestBlocks(event, people({ ana: '########' })), []);
      assert.deepEqual(findBestBlocks(event, people({ ana: '####....', ben: '....####' })), []);
    });

    it('returns 5 blocks by default and as many as limit asks for', () => {
      const event = makeEvent({ slotsPerDay: 18, minAttendees: 1 });
      const participants = people({ ana: '##.##.##.##.##.##.' });
      assert.equal(findBestBlocks(event, participants).length, 5);
      assert.deepEqual(ranges(event, participants, { limit: 2 }), [
        [0, 2],
        [3, 5],
      ]);
      assert.equal(findBestBlocks(event, participants, { limit: 99 }).length, 6);
    });

    it('lists attendees and absentees in the order they were given', () => {
      const participants = people({ zoe: '##......', ana: '........', max: '##......' });
      const [block] = findBestBlocks(makeEvent(), participants);
      assert.deepEqual(block.attendeeIds, ['zoe', 'max']);
      assert.deepEqual(block.missingIds, ['ana']);
    });

    it('returns frozen blocks and does not change its input', () => {
      const participants = people({ ana: '####....', ben: '####....' });
      const before = participants.map((p) => p.slots.slice());
      const [block] = findBestBlocks(makeEvent(), participants);

      assert.ok(Object.isFrozen(block));
      assert.ok(Object.isFrozen(block.attendeeIds));
      assert.ok(Object.isFrozen(block.missingIds));
      assert.deepEqual(
        participants.map((p) => p.slots),
        before,
      );
    });

    it('rejects invalid input', () => {
      const event = makeEvent();
      const participants = people({ ana: '........' });
      assert.throws(() => findBestBlocks(event, 'ana'), TypeError);
      assert.throws(() => findBestBlocks(event, people({ ana: '....' })), RangeError);
      assert.throws(() => findBestBlocks(event, [...participants, ...participants]), RangeError);
      assert.throws(() => findBestBlocks(event, participants, { limit: 0 }), RangeError);
    });
  });
}
