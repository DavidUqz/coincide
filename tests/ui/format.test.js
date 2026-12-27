import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createEvent } from '../../src/js/core/time.js';

// The formatters read the time zone when the module loads, so it has to be set before.
process.env.TZ = 'America/Mexico_City';
const {
  describeEvent,
  formatCount,
  formatDayParts,
  formatDuration,
  formatHours,
  formatIsoDate,
  formatLongDay,
  formatNames,
  formatSlotRange,
  formatTime,
} = await import('../../src/js/ui/format.js');

const MONDAY_9AM = Date.UTC(2026, 10, 16, 15, 0);
const DAY = 24 * 60 * 60 * 1000;

describe('formats', () => {
  it('writes times with 24 hours', () => {
    assert.equal(formatTime(MONDAY_9AM), '09:00');
    assert.equal(formatTime(MONDAY_9AM + 15 * 60 * 60 * 1000), '00:00');
  });

  it('writes days in Spanish, without the comma that Intl adds', () => {
    assert.equal(formatLongDay(MONDAY_9AM), 'lunes 16 de noviembre');
  });

  it('writes the local date, which can be another one in UTC', () => {
    const at10pm = Date.UTC(2026, 10, 17, 4, 0);
    assert.equal(new Date(at10pm).toISOString().slice(0, 10), '2026-11-17');
    assert.equal(formatIsoDate(at10pm), '2026-11-16');
  });

  it('separates the parts of a short date', () => {
    assert.deepEqual(formatDayParts(MONDAY_9AM), { weekday: 'lun', day: '16', month: 'nov' });
  });

  it('writes durations', () => {
    const readable = (slots) => formatDuration(slots).replaceAll('\u00a0', ' ');
    assert.deepEqual([0, 1, 2, 3, 48].map(readable), [
      '0 h',
      '30 min',
      '1 h',
      '1 h 30 min',
      '24 h',
    ]);
  });

  it('writes short amounts of hours', () => {
    assert.deepEqual([0, 1, 2, 25].map(formatHours), [
      '0\u00a0h',
      '0.5\u00a0h',
      '1\u00a0h',
      '12.5\u00a0h',
    ]);
  });

  it('writes the hours of a range, also when it ends with the day or the event', () => {
    const event = createEvent({
      title: 'Junta',
      dayStarts: [MONDAY_9AM, MONDAY_9AM + DAY],
      slotsPerDay: 30,
      minSlots: 1,
      minAttendees: 1,
    });
    assert.equal(formatSlotRange(event, 0, 3), '09:00 a 10:30');
    assert.equal(formatSlotRange(event, 28, 30), '23:00 a 00:00');
    assert.equal(formatSlotRange(event, 58, 60), '23:00 a 00:00');
  });

  it('writes lists of names, and shortens the long ones', () => {
    assert.equal(formatNames(['Ana']), 'Ana');
    assert.equal(formatNames(['Ana', 'Beto']), 'Ana y Beto');
    assert.equal(formatNames(['Ana', 'Beto', 'Cami']), 'Ana, Beto y Cami');
    assert.equal(formatNames(['Ana', 'Beto', 'Cami', 'Dani']), 'Ana, Beto y 2 más');
  });

  it('chooses singular or plural', () => {
    assert.equal(formatCount(1, 'persona', 'personas'), '1 persona');
    assert.equal(formatCount(0, 'persona', 'personas'), '0 personas');
  });

  it('describes an event', () => {
    const base = { title: 'Junta', slotsPerDay: 26, minSlots: 2, minAttendees: 3 };
    const oneDay = createEvent({ ...base, dayStarts: [MONDAY_9AM] });
    const twoDays = createEvent({ ...base, dayStarts: [MONDAY_9AM, MONDAY_9AM + DAY] });
    assert.equal(
      describeEvent(oneDay),
      'El lunes 16 de noviembre, de 09:00 a 22:00. Buscan al menos 1\u00a0h con 3 personas o más.',
    );
    assert.match(describeEvent(twoDays), /^Del lunes 16 al martes 17 de noviembre, /);
    const twoMonths = createEvent({ ...base, dayStarts: [MONDAY_9AM, MONDAY_9AM + 15 * DAY] });
    assert.match(describeEvent(twoMonths), /^Del lunes 16 de noviembre al martes 1 de diciembre, /);
  });

  it('says when the days of an event go past midnight', () => {
    // From 09:00 to midnight in Mexico City, and the same number of hours starting at 15:00.
    const base = { title: 'Junta', slotsPerDay: 30, minSlots: 2, minAttendees: 3 };
    const untilMidnight = createEvent({ ...base, dayStarts: [MONDAY_9AM] });
    const pastMidnight = createEvent({ ...base, dayStarts: [MONDAY_9AM + DAY / 4] });
    assert.match(describeEvent(untilMidnight), /de 09:00 a 00:00\. /);
    assert.match(describeEvent(pastMidnight), /de 15:00 a 06:00 del día siguiente\. /);
  });
});
