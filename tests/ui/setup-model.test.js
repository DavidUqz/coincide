import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createEvent } from '../../src/js/core/time.js';
import { validateSetup } from '../../src/js/ui/setup-model.js';

// Node applies changes of TZ while it runs, and each test file runs in its own process.
const useTimeZone = (zone) => {
  process.env.TZ = zone;
};
useTimeZone('America/Mexico_City');
afterEach(() => useTimeZone('America/Mexico_City'));

/** What the form sends when everything is right; each test overrides what it cares about. */
const raw = (overrides = {}) => ({
  ownerName: 'Ana',
  title: 'Revisión del proyecto final',
  startDate: '2026-11-16',
  days: '7',
  startHour: '8',
  endHour: '22',
  minDuration: '60',
  minAttendees: '3',
  ...overrides,
});
const fieldsAndCodes = (overrides) =>
  validateSetup(raw(overrides)).issues.map(({ field, code }) => [field, code]);

describe('validateSetup', () => {
  it('builds a valid event input from the strings of the form', () => {
    const { ok, input, ownerName, issues } = validateSetup(raw({ ownerName: '  Ana  María ' }));
    assert.equal(ok, true);
    assert.deepEqual(issues, []);
    assert.equal(ownerName, 'Ana María');

    const event = createEvent(input);
    assert.equal(event.dayStarts.length, 7);
    assert.equal(event.slotsPerDay, 28);
    assert.equal(event.minSlots, 2);
    assert.equal(event.minAttendees, 3);
  });

  it('reads the date in local time: 08:00 in Mexico City is 14:00 UTC of the same day', () => {
    const { input } = validateSetup(raw());
    assert.equal(input.dayStarts[0], Date.UTC(2026, 10, 16, 14, 0));
  });

  it('continues into the next month', () => {
    const { input } = validateSetup(raw({ startDate: '2026-11-30', days: '3' }));
    assert.deepEqual(input.dayStarts, [
      Date.UTC(2026, 10, 30, 14, 0),
      Date.UTC(2026, 11, 1, 14, 0),
      Date.UTC(2026, 11, 2, 14, 0),
    ]);
  });

  it('keeps every day at 08:00 when the clocks change (Tijuana, November 1, 2026)', () => {
    useTimeZone('America/Tijuana');
    const { ok, input } = validateSetup(raw({ startDate: '2026-10-31', days: '3' }));
    assert.equal(ok, true);
    assert.deepEqual(input.dayStarts, [
      Date.UTC(2026, 9, 31, 15, 0), // UTC-7
      Date.UTC(2026, 10, 1, 16, 0), // UTC-8, 25 hours later
      Date.UTC(2026, 10, 2, 16, 0),
    ]);
  });

  it('explains that a day of 23 hours cannot have 24 hours of slots', () => {
    useTimeZone('America/Tijuana');
    const allDay = { startDate: '2027-03-14', days: '2', startHour: '0' };
    assert.deepEqual(fieldsAndCodes({ ...allDay, endHour: '24' }), [['endHour', 'overlap']]);
    assert.deepEqual(fieldsAndCodes({ ...allDay, endHour: '23' }), []);
  });

  it('rejects dates that do not exist, instead of correcting them in silence', () => {
    for (const startDate of ['2026-02-30', '2026-13-01', '16/11/2026', '', '0050-01-01']) {
      assert.deepEqual(fieldsAndCodes({ startDate }), [['startDate', 'invalid']], startDate);
    }
  });

  it('rejects an end time that is not after the start', () => {
    assert.deepEqual(fieldsAndCodes({ startHour: '14', endHour: '10' }), [['endHour', 'order']]);
    assert.deepEqual(fieldsAndCodes({ startHour: '10', endHour: '10' }), [['endHour', 'order']]);
  });

  it('notices that the meeting does not fit in the day', () => {
    const { issues } = validateSetup(raw({ startHour: '8', endHour: '10', minDuration: '180' }));
    assert.deepEqual(issues, [{ field: 'minDuration', code: 'range', min: 1, max: 4 }]);
  });

  it('reports all the problems at once, one per field, in the order of the screen', () => {
    const overrides = { minAttendees: 'tres', startDate: '', ownerName: ' ' };
    assert.deepEqual(fieldsAndCodes(overrides), [
      ['ownerName', 'length'],
      ['startDate', 'invalid'],
      ['minAttendees', 'type'],
    ]);
  });

  it('does not trust the lists: anybody can edit the page', () => {
    assert.deepEqual(fieldsAndCodes({ days: '40' }), [['days', 'range']]);
    assert.deepEqual(fieldsAndCodes({ minDuration: '45' }), [['minDuration', 'invalid']]);
    assert.deepEqual(fieldsAndCodes({ startHour: '-1' }), [['startHour', 'type']]);
  });

  it('survives an empty form', () => {
    assert.equal(validateSetup({}).ok, false);
  });
});
