import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { assertParticipants } from '../../src/js/core/participants.js';
import { createEvent } from '../../src/js/core/time.js';
import { slotsFromPattern } from '../helpers/patterns.js';

const event = createEvent({
  title: 'Team sync',
  dayStarts: [Date.UTC(2026, 10, 9, 14, 0)],
  slotsPerDay: 4,
  minSlots: 1,
  minAttendees: 1,
});
const person = (id, pattern = '....') => ({ id, name: id, slots: slotsFromPattern(pattern) });

describe('assertParticipants', () => {
  it('accepts an empty list and valid participants', () => {
    assert.doesNotThrow(() => assertParticipants(event, []));
    assert.doesNotThrow(() => assertParticipants(event, [person('ana'), person('ben')]));
  });

  it('rejects something that is not a list', () => {
    assert.throws(() => assertParticipants(event, { ana: person('ana') }), TypeError);
  });

  it('rejects empty ids and ids that are not strings', () => {
    assert.throws(() => assertParticipants(event, [person('')]), TypeError);
    assert.throws(() => assertParticipants(event, [person(7)]), TypeError);
  });

  it('rejects repeated ids', () => {
    const participants = [person('ana'), person('ben'), person('ana')];
    assert.throws(() => assertParticipants(event, participants), {
      name: 'RangeError',
      message: /"ana"/,
    });
  });

  it('rejects participants whose availability does not match the event', () => {
    assert.throws(() => assertParticipants(event, [person('ana', '.....')]), RangeError);
  });
});
