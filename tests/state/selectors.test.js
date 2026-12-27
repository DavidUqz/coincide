import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getPeopleForSearch } from '../../src/js/state/selectors.js';
import { buildEvent } from '../helpers/generators.js';
import { patternFromSlots, slotsFromPattern } from '../helpers/patterns.js';

const event = buildEvent({ days: 3, slotsPerDay: 2, minSlots: 1, minAttendees: 1 });
const participants = [
  { id: 'a', name: 'Ana', slots: slotsFromPattern('##|##|##') },
  { id: 'b', name: 'Beto', slots: slotsFromPattern('..|.#|#.') },
];
const state = { event, participants, holidays: ['Año Nuevo', null, 'Navidad'], skipHolidays: true };
const draw = (people) => people.map(({ slots }) => patternFromSlots(slots, 2));

describe('getPeopleForSearch', () => {
  it('leaves nobody available on holidays, without changing the originals', () => {
    assert.deepEqual(draw(getPeopleForSearch(state)), ['..|##|..', '..|.#|..']);
    assert.deepEqual(draw(participants), ['##|##|##', '..|.#|#.']);
  });

  it('gives the same list when there is nothing to skip', () => {
    for (const changes of [
      { skipHolidays: false },
      { holidays: [] }, // they have not arrived yet
      { holidays: [null, null, null] },
    ]) {
      assert.equal(getPeopleForSearch({ ...state, ...changes }), participants);
    }
  });
});
