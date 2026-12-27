import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_STATE, createActions } from '../../src/js/state/actions.js';
import { createHistory } from '../../src/js/state/history.js';
import { createStore } from '../../src/js/state/store.js';
import { createGesture } from '../../src/js/ui/grid-gesture.js';
import { patternFromSlots } from '../helpers/patterns.js';

const DAY = 24 * 60 * 60 * 1000;
const MONDAY = Date.UTC(2026, 10, 16, 14, 0);
const at = (day, position) => ({ slot: day * 4 + position, day, position });

let store;
let actions;
let gesture;

beforeEach(() => {
  let ids = 0;
  store = createStore(INITIAL_STATE);
  actions = createActions({
    store,
    history: createHistory(),
    newId: () => `id-${++ids}`,
    now: () => 0,
  });
  gesture = createGesture({ store, actions });
  actions.startMeeting(
    {
      title: 'Junta',
      dayStarts: [MONDAY, MONDAY + DAY],
      slotsPerDay: 4,
      minSlots: 1,
      minAttendees: 1,
    },
    'Ana',
  );
});

const draw = (person = 0) => patternFromSlots(store.getState().participants[person].slots, 4);

function drag(from, to, options) {
  gesture.start({ pointerId: 1, cell: from, ...options });
  gesture.move(1, to);
  gesture.end(1);
}

describe('gesture', () => {
  it('marks a rectangle, and clears it when it starts over a marked cell', () => {
    drag(at(0, 1), at(1, 2));
    assert.equal(draw(), '.##.|.##.');
    drag(at(0, 2), at(0, 3));
    assert.equal(draw(), '.#..|.##.');
  });

  it('goes on writing the same where the last one ended, if it is asked to', () => {
    drag(at(0, 0), at(0, 1));
    drag(at(0, 1), at(0, 2), { extend: true });
    assert.equal(draw(), '###.|....');

    actions.undo();
    actions.undo();
    drag(at(0, 2), at(0, 3), { extend: true }); // that cell is no longer marked
    assert.equal(draw(), '..##|....');
  });

  it('is only one at a time', () => {
    assert.equal(gesture.start({ pointerId: 1, cell: at(0, 0) }), true);
    assert.equal(gesture.start({ pointerId: 2, cell: at(1, 0) }), false);
    gesture.move(2, at(1, 3));
    assert.equal(draw(), '#...|....');
  });

  it('does not exist in the view of the group', () => {
    actions.showGroup();
    assert.equal(gesture.start({ pointerId: 1, cell: at(0, 0) }), false);
    assert.equal(gesture.isActive(), false);
    assert.equal(draw(), '....|....');
  });

  it('never writes over another person chosen with a second finger', () => {
    actions.addParticipant('Beto');
    const [ana, beto] = store.getState().participants;
    actions.showPerson(ana.id);
    gesture.start({ pointerId: 1, cell: at(0, 0) });
    actions.showPerson(beto.id);
    gesture.move(1, at(1, 3));
    gesture.end(1);
    assert.equal(draw(0), '#...|....');
    assert.equal(draw(1), '....|....');
  });
});
