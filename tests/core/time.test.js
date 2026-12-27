import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_INSTANT,
  SLOT_MS,
  checkEventInput,
  createEvent,
  dayOf,
  isValidWindow,
  slotAt,
  slotInDay,
  rangeToInstants,
  slotToInstant,
  totalSlots,
} from '../../src/js/core/time.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// Monday 2026-11-09, 08:00 in Mexico City (UTC-6) = 14:00 UTC.
// In Date.UTC months start at zero, so 10 is November.
const MON_8AM = Date.UTC(2026, 10, 9, 14, 0);

/** A valid input; each test overrides only what it cares about. */
function eventInput(overrides = {}) {
  return {
    title: 'Team sync',
    dayStarts: [MON_8AM, MON_8AM + DAY],
    slotsPerDay: 28, // 08:00–22:00
    minSlots: 2,
    minAttendees: 2,
    ...overrides,
  };
}

const makeEvent = (overrides) => createEvent(eventInput(overrides));
const consecutiveDays = (count) => Array.from({ length: count }, (_, d) => MON_8AM + d * DAY);

describe('createEvent', () => {
  it('returns an event with the given fields', () => {
    assert.deepEqual(makeEvent(), eventInput());
  });

  it('cleans the title', () => {
    assert.equal(makeEvent({ title: '  Team   sync ' }).title, 'Team sync');
  });

  it('freezes the event and its list of days', () => {
    const event = makeEvent();
    assert.ok(Object.isFrozen(event));
    assert.ok(Object.isFrozen(event.dayStarts));
  });

  it('copies the list of days, so later changes by the caller do not reach the event', () => {
    const dayStarts = [MON_8AM];
    const event = makeEvent({ dayStarts });
    dayStarts.push(MON_8AM + DAY);
    assert.equal(event.dayStarts.length, 1);
  });

  describe('accepts the limits of every field', () => {
    const cases = [
      ['a title of 1 character', { title: 'x' }],
      ['a title of 80 characters', { title: 'x'.repeat(80) }],
      ['14 days', { dayStarts: consecutiveDays(14) }],
      ['the last instant that fits', { dayStarts: [MAX_INSTANT] }],
      ['1 slot per day', { slotsPerDay: 1, minSlots: 1 }],
      ['48 slots per day', { slotsPerDay: 48 }],
      ['a meeting as long as the day', { minSlots: 28 }],
      ['1 attendee', { minAttendees: 1 }],
      ['255 attendees', { minAttendees: 255 }],
    ];
    for (const [description, overrides] of cases) {
      it(description, () => assert.doesNotThrow(() => makeEvent(overrides)));
    }
  });

  describe('rejects', () => {
    const cases = [
      ['a title that is not a string', { title: 42 }, 'TypeError', /^title/],
      ['an empty title', { title: '' }, 'RangeError', /^title/],
      ['a title with only spaces', { title: '   ' }, 'RangeError', /^title/],
      ['a title of 81 characters', { title: 'x'.repeat(81) }, 'RangeError', /^title/],
      ['days that are not a list', { dayStarts: MON_8AM }, 'TypeError', /^dayStarts/],
      ['no days', { dayStarts: [] }, 'RangeError', /^dayStarts/],
      ['15 days', { dayStarts: consecutiveDays(15) }, 'RangeError', /^dayStarts/],
      ['NaN as a day', { dayStarts: [NaN] }, 'TypeError', /^dayStarts\[0\]/],
      ['Infinity as a day', { dayStarts: [Infinity] }, 'TypeError', /^dayStarts\[0\]/],
      ['a fractional instant', { dayStarts: [1.5] }, 'TypeError', /^dayStarts\[0\]/],
      ['an instant before 1970', { dayStarts: [-60_000] }, 'RangeError', /^dayStarts\[0\]/],
      ['an instant with seconds', { dayStarts: [MON_8AM + 1000] }, 'RangeError', /^dayStarts\[0\]/],
      ['unsorted days', { dayStarts: [MON_8AM + DAY, MON_8AM] }, 'RangeError', /^dayStarts\[1\]/],
      ['repeated days', { dayStarts: [MON_8AM, MON_8AM] }, 'RangeError', /^dayStarts\[1\]/],
      [
        'days that overlap (10 h apart, 14 h long)',
        { dayStarts: [MON_8AM, MON_8AM + 10 * HOUR] },
        'RangeError',
        /^dayStarts\[1\]/,
      ],
      ['0 slots per day', { slotsPerDay: 0 }, 'RangeError', /^slotsPerDay/],
      ['49 slots per day', { slotsPerDay: 49 }, 'RangeError', /^slotsPerDay/],
      ['1.5 slots per day', { slotsPerDay: 1.5 }, 'TypeError', /^slotsPerDay/],
      ['a meeting of 0 slots', { minSlots: 0 }, 'RangeError', /^minSlots/],
      ['a meeting longer than the day', { minSlots: 29 }, 'RangeError', /^minSlots/],
      ['0 attendees', { minAttendees: 0 }, 'RangeError', /^minAttendees/],
      ['256 attendees', { minAttendees: 256 }, 'RangeError', /^minAttendees/],
    ];
    for (const [description, overrides, name, message] of cases) {
      it(description, () => {
        assert.throws(() => makeEvent(overrides), { name, message });
      });
    }
  });
});

describe('checkEventInput', () => {
  const fieldsAndCodes = (input) => checkEventInput(input).map(({ field, code }) => [field, code]);

  it('returns a frozen empty list for a valid input', () => {
    const issues = checkEventInput(eventInput());
    assert.deepEqual(issues, []);
    assert.ok(Object.isFrozen(issues));
  });

  it('reports every invalid field at once, always in the same order', () => {
    const input = eventInput({ minAttendees: 0, minSlots: 'two', title: '' });
    assert.deepEqual(fieldsAndCodes(input), [
      ['title', 'length'],
      ['minSlots', 'type'],
      ['minAttendees', 'range'],
    ]);
  });

  it('includes the limits, so that a message can mention them', () => {
    assert.deepEqual(checkEventInput(eventInput({ minSlots: 29 })), [
      { field: 'minSlots', code: 'range', min: 1, max: 28 },
    ]);
  });

  it('skips the checks that depend on an invalid slotsPerDay', () => {
    const input = eventInput({
      slotsPerDay: 0,
      minSlots: 40,
      dayStarts: [MON_8AM, MON_8AM + HOUR],
    });
    assert.deepEqual(fieldsAndCodes(input), [['slotsPerDay', 'range']]);
  });

  it('says which day is out of order', () => {
    const input = eventInput({ dayStarts: [MON_8AM, MON_8AM + 2 * DAY, MON_8AM + DAY] });
    assert.deepEqual(checkEventInput(input), [{ field: 'dayStarts', code: 'order', index: 2 }]);
  });

  for (const input of [undefined, null, 42, 'event', []]) {
    it(`reports the five fields, without throwing, for ${JSON.stringify(input)}`, () => {
      assert.equal(checkEventInput(input).length, 5);
    });
  }
});

describe('slot arithmetic', () => {
  const event = makeEvent();

  it('counts the slots of all days', () => {
    assert.equal(totalSlots(event), 56);
  });

  it('locates slots at both sides of a day boundary', () => {
    const located = [0, 27, 28, 55].map((s) => [dayOf(event, s), slotInDay(event, s)]);
    assert.deepEqual(located, [
      [0, 0],
      [0, 27],
      [1, 0],
      [1, 27],
    ]);
  });

  it('finds the slot of a day and a position, the inverse operation', () => {
    for (const s of [0, 27, 28, 55]) {
      assert.equal(slotAt(event, dayOf(event, s), slotInDay(event, s)), s);
    }
    assert.throws(() => slotAt(event, 2, 0), RangeError);
    assert.throws(() => slotAt(event, 0, 28), RangeError);
  });

  it('converts slots to instants', () => {
    assert.equal(slotToInstant(event, 0), MON_8AM);
    assert.equal(slotToInstant(event, 3), MON_8AM + 3 * SLOT_MS);
    assert.equal(slotToInstant(event, 28), MON_8AM + DAY);
  });

  it('respects days of 23 hours', () => {
    const shortDay = makeEvent({ dayStarts: [MON_8AM, MON_8AM + 23 * HOUR] });
    assert.equal(slotToInstant(shortDay, 28), MON_8AM + 23 * HOUR);
  });

  for (const locate of [dayOf, slotInDay, slotToInstant]) {
    it(`${locate.name} rejects anything that is not a slot of the event`, () => {
      assert.throws(() => locate(event, -1), RangeError);
      assert.throws(() => locate(event, 56), RangeError);
      assert.throws(() => locate(event, 2.5), TypeError);
    });
  }
});

describe('rangeToInstants', () => {
  const event = makeEvent();

  it('ends where the last slot of the range ends', () => {
    const range = rangeToInstants(event, 2, 5);
    assert.deepEqual(range, { startsAt: MON_8AM + 2 * SLOT_MS, endsAt: MON_8AM + 5 * SLOT_MS });
  });

  it('does not jump to the next day at the end of a day, nor fail at the end of the event', () => {
    assert.equal(rangeToInstants(event, 26, 28).endsAt, MON_8AM + 28 * SLOT_MS);
    assert.equal(rangeToInstants(event, 54, 56).endsAt, MON_8AM + DAY + 28 * SLOT_MS);
  });
});

describe('isValidWindow', () => {
  const event = makeEvent();
  const cases = [
    ['a window inside a day', 4, 2, true],
    ['a window that ends exactly when the day ends', 26, 2, true],
    ['a window that takes the whole second day', 28, 28, true],
    ['a window that crosses into the next day', 27, 2, false],
    ['a window past the end of the event', 55, 2, false],
    ['a start after the last slot', 56, 1, false],
    ['a negative start', -1, 2, false],
    ['an empty window', 4, 0, false],
    ['values that are not integers', 1.5, '2', false],
    ['nothing at all', undefined, undefined, false],
  ];
  for (const [description, start, length, expected] of cases) {
    it(`${expected ? 'accepts' : 'rejects'} ${description}`, () => {
      assert.equal(isValidWindow(event, start, length), expected);
    });
  }
});
