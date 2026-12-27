import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createEvent } from '../../src/js/core/time.js';

// The formatters read the time zone when the module loads, so it has to be set before.
process.env.TZ = 'America/Mexico_City';
const { describeEvent, formatCount, formatDayParts, formatDuration, formatLongDay, formatTime } =
  await import('../../src/js/ui/format.js');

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
    assert.match(describeEvent(twoDays), /^Del lunes 16 de noviembre al martes 17 de noviembre, /);
  });
});
