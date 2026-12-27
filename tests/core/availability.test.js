import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateAvailability,
  assertAvailability,
  countAvailable,
  createAvailability,
  setRange,
  setRect,
} from '../../src/js/core/availability.js';
import { createEvent } from '../../src/js/core/time.js';
import { patternFromSlots, slotsFromPattern } from '../helpers/patterns.js';

const DAY = 24 * 60 * 60 * 1000;
const MON_8AM = Date.UTC(2026, 10, 9, 14, 0);

// 3 days of 6 slots.
const event = createEvent({
  title: 'Team sync',
  dayStarts: [MON_8AM, MON_8AM + DAY, MON_8AM + 2 * DAY],
  slotsPerDay: 6,
  minSlots: 2,
  minAttendees: 2,
});
const EMPTY = slotsFromPattern('......|......|......');
const FULL = slotsFromPattern('######|######|######');
const draw = (slots) => patternFromSlots(slots, event.slotsPerDay);

describe('createAvailability', () => {
  it('starts with one busy slot for each slot of the event', () => {
    const slots = createAvailability(event);
    assert.ok(slots instanceof Uint8Array);
    assert.equal(draw(slots), '......|......|......');
  });
});

describe('assertAvailability', () => {
  it('accepts a valid availability', () => {
    assert.doesNotThrow(() => assertAvailability(event, FULL));
  });

  it('rejects a plain array, even with the right content', () => {
    assert.throws(() => assertAvailability(event, [...FULL]), TypeError);
  });

  it('rejects the wrong number of slots', () => {
    assert.throws(() => assertAvailability(event, new Uint8Array(17)), {
      name: 'RangeError',
      message: /18 values, not 17/,
    });
  });

  it('rejects values other than 0 and 1, saying where', () => {
    const slots = createAvailability(event);
    slots[4] = 2;
    assert.throws(() => assertAvailability(event, slots), {
      name: 'RangeError',
      message: /^slots\[4\]/,
    });
  });
});

describe('setRange', () => {
  it('sets exactly [start, end)', () => {
    assert.equal(draw(setRange(event, EMPTY, 2, 5, 1)), '..###.|......|......');
  });

  it('can clear slots and cross from one day to the next', () => {
    assert.equal(draw(setRange(event, FULL, 4, 8, 0)), '####..|..####|######');
  });

  it('returns an identical copy for an empty range', () => {
    const copy = setRange(event, FULL, 3, 3, 0);
    assert.deepEqual(copy, FULL);
    assert.notEqual(copy, FULL);
  });

  it('never changes the original', () => {
    setRange(event, EMPTY, 0, 18, 1);
    assert.equal(countAvailable(EMPTY), 0);
  });

  it('rejects invalid ranges and values', () => {
    assert.throws(() => setRange(event, EMPTY, 5, 2, 1), RangeError);
    assert.throws(() => setRange(event, EMPTY, 0, 19, 1), RangeError);
    assert.throws(() => setRange(event, EMPTY, -1, 2, 1), RangeError);
    assert.throws(() => setRange(event, EMPTY, 0, 2, 2), RangeError);
  });
});

describe('setRect', () => {
  it('sets a single cell', () => {
    const rect = { fromDay: 1, toDay: 1, fromSlot: 3, toSlot: 3 };
    assert.equal(draw(setRect(event, EMPTY, rect, 1)), '......|...#..|......');
  });

  it('sets the same rows in every day, and nothing between them', () => {
    const rect = { fromDay: 0, toDay: 2, fromSlot: 1, toSlot: 2 };
    assert.equal(draw(setRect(event, EMPTY, rect, 1)), '.##...|.##...|.##...');
  });

  it('gives the same result whichever corner the gesture starts from', () => {
    const backwards = { fromDay: 2, toDay: 0, fromSlot: 2, toSlot: 1 };
    assert.equal(draw(setRect(event, EMPTY, backwards, 1)), '.##...|.##...|.##...');
  });

  it('can clear, and never changes the original', () => {
    const rect = { fromDay: 1, toDay: 2, fromSlot: 0, toSlot: 5 };
    assert.equal(draw(setRect(event, FULL, rect, 0)), '######|......|......');
    assert.equal(countAvailable(FULL), 18);
  });

  it('rejects cells outside the calendar', () => {
    const rect = { fromDay: 0, toDay: 0, fromSlot: 0, toSlot: 0 };
    assert.throws(() => setRect(event, EMPTY, { ...rect, toDay: 3 }, 1), RangeError);
    assert.throws(() => setRect(event, EMPTY, { ...rect, fromSlot: 6 }, 1), RangeError);
    assert.throws(() => setRect(event, EMPTY, rect, 7), RangeError);
  });
});

describe('countAvailable', () => {
  it('counts the free slots', () => {
    assert.equal(countAvailable(slotsFromPattern('.##...|#....#|......')), 4);
  });
});

describe('aggregateAvailability', () => {
  it('counts how many people are free in each slot', () => {
    const participants = [
      '##....|......|.....#',
      '.#....|......|.....#',
      '.##...|......|......',
    ].map((pattern) => ({ slots: slotsFromPattern(pattern) }));
    const counts = aggregateAvailability(event, participants);
    assert.equal(counts.join(''), '131000' + '000000' + '000002');
  });

  it('is all zeros without people', () => {
    assert.equal(aggregateAvailability(event, []).join(''), '0'.repeat(18));
  });
});
