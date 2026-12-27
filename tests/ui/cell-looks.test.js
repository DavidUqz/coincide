import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createEvent } from '../../src/js/core/time.js';
import { slotsFromPattern } from '../helpers/patterns.js';

process.env.TZ = 'America/Mexico_City';
const { groupLooks, personLooks } = await import('../../src/js/ui/cell-looks.js');

const MONDAY_9AM = Date.UTC(2026, 10, 16, 15, 0);
const DAY = 24 * 60 * 60 * 1000;
const event = createEvent({
  title: 'Junta',
  dayStarts: [MONDAY_9AM, MONDAY_9AM + DAY],
  slotsPerDay: 5,
  minSlots: 1,
  minAttendees: 1,
});

const runs = (looks) => looks.map(({ run }) => run);
const texts = (looks) => looks.map(({ text, more }) => text + more);

describe('personLooks', () => {
  it('gives each cell its part of the block, and the hours to the first one', () => {
    const looks = personLooks(event, slotsFromPattern('.###.|#....'));
    assert.deepEqual(runs(looks), ['', 'start', 'middle', 'end', '', 'only', '', '', '', '']);
    assert.deepEqual(texts(looks).filter(Boolean), ['09:30 a 11:00', '09:00 a 09:30']);
  });

  it('does not join the end of a day with the start of the next one', () => {
    const looks = personLooks(event, slotsFromPattern('...##|##...'));
    assert.deepEqual(runs(looks).slice(3, 7), ['start', 'end', 'start', 'end']);
  });
});

describe('groupLooks', () => {
  it('starts a block where the number of people changes', () => {
    const looks = groupLooks(event, [0, 1, 1, 3, 0, 3, 3, 3, 3, 3], 3);
    assert.deepEqual(texts(looks).join(), ',1,,3,,3,,,,');
    assert.deepEqual(looks.map(({ level }) => level).join(''), '1144' + '4444');
  });
});
