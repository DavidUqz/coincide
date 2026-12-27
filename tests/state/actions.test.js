import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_STATE, createActions } from '../../src/js/state/actions.js';
import { createHistory } from '../../src/js/state/history.js';
import { getActiveParticipant } from '../../src/js/state/selectors.js';
import { createStore } from '../../src/js/state/store.js';
import { patternFromSlots, slotsFromPattern } from '../helpers/patterns.js';

const INPUT = {
  title: 'Junta',
  dayStarts: [Date.UTC(2026, 10, 16, 14, 0)],
  slotsPerDay: 6,
  minSlots: 1,
  minAttendees: 1,
};

let store;
let actions;

beforeEach(() => {
  let ids = 0;
  store = createStore(INITIAL_STATE);
  actions = createActions({ store, history: createHistory(), newId: () => `id-${++ids}` });
  actions.startEvent(INPUT, 'Ana');
});

const activeSlots = () => patternFromSlots(getActiveParticipant(store.getState()).slots, 6);

describe('actions', () => {
  it('start an event with its organizer, ready to edit', () => {
    const { event, participants, activeId, canUndo } = store.getState();
    assert.equal(event.title, 'Junta');
    assert.deepEqual(participants, [
      { id: 'id-1', name: 'Ana', slots: slotsFromPattern('......') },
    ]);
    assert.equal(activeId, 'id-1');
    assert.equal(canUndo, false);
  });

  it('toggle a slot, undo it and redo it', () => {
    actions.toggleSlot(3);
    assert.equal(activeSlots(), '...#..');
    assert.equal(actions.undo(), true);
    assert.equal(activeSlots(), '......');
    assert.equal(actions.redo(), true);
    assert.equal(activeSlots(), '...#..');
    actions.toggleSlot(3);
    assert.equal(activeSlots(), '......');
  });

  it('say when there is nothing to undo or redo', () => {
    assert.equal(actions.undo(), false);
    assert.equal(actions.redo(), false);
  });

  it('keep canUndo and canRedo up to date in the state', () => {
    const flags = () => [store.getState().canUndo, store.getState().canRedo];
    actions.toggleSlot(0);
    assert.deepEqual(flags(), [true, false]);
    actions.undo();
    assert.deepEqual(flags(), [false, true]);
  });

  it('turn a whole gesture into a single step', () => {
    actions.toggleSlot(0);
    const before = store.getState().participants;
    for (const pattern of ['#.#...', '#.##..', '#.###.'])
      actions.preview(slotsFromPattern(pattern));
    actions.checkpoint(before);

    assert.equal(activeSlots(), '#.###.');
    actions.undo();
    assert.equal(activeSlots(), '#.....');
    actions.undo();
    assert.equal(activeSlots(), '......');
  });

  it('discard a cancelled gesture without leaving a step', () => {
    const before = store.getState().participants;
    actions.preview(slotsFromPattern('######'));
    actions.restore(before);
    assert.equal(store.getState().participants, before);
    assert.equal(store.getState().canUndo, false);
  });

  it('do not record how the finger behaves', () => {
    actions.setPaintMode(true);
    assert.equal(store.getState().paintMode, true);
    assert.equal(store.getState().canUndo, false);
  });

  it('leave no step for a gesture that changed nothing', () => {
    actions.checkpoint(store.getState().participants);
    assert.equal(store.getState().canUndo, false);
  });

  it('never modify the previous state', () => {
    const { participants } = store.getState();
    actions.toggleSlot(2);
    assert.equal(patternFromSlots(participants[0].slots, 6), '......');
  });

  it('forget the history when another event starts', () => {
    actions.toggleSlot(0);
    actions.startEvent(INPUT, 'Beto');
    assert.equal(store.getState().canUndo, false);
    assert.equal(actions.undo(), false);
  });
});
