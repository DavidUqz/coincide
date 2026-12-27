import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_STATE, createActions } from '../../src/js/state/actions.js';
import { createHistory } from '../../src/js/state/history.js';
import { getEditedParticipant } from '../../src/js/state/selectors.js';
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

const activeSlots = () => patternFromSlots(getEditedParticipant(store.getState()).slots, 6);

/** A gesture that ends with this availability. */
function mark(pattern) {
  actions.preview(slotsFromPattern(pattern));
  actions.checkpoint();
}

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

  it('mark slots, undo it and redo it', () => {
    mark('...#..');
    assert.equal(activeSlots(), '...#..');
    assert.equal(actions.undo(), true);
    assert.equal(activeSlots(), '......');
    assert.equal(actions.redo(), true);
    assert.equal(activeSlots(), '...#..');
  });

  it('say when there is nothing to undo or redo', () => {
    assert.equal(actions.undo(), false);
    assert.equal(actions.redo(), false);
  });

  it('keep canUndo and canRedo up to date in the state', () => {
    const flags = () => [store.getState().canUndo, store.getState().canRedo];
    mark('#.....');
    assert.deepEqual(flags(), [true, false]);
    actions.undo();
    assert.deepEqual(flags(), [false, true]);
  });

  it('turn a whole gesture into a single step', () => {
    mark('#.....');
    for (const pattern of ['#.#...', '#.##..', '#.###.'])
      actions.preview(slotsFromPattern(pattern));
    actions.checkpoint();

    assert.equal(activeSlots(), '#.###.');
    actions.undo();
    assert.equal(activeSlots(), '#.....');
    actions.undo();
    assert.equal(activeSlots(), '......');
  });

  it('discard a cancelled gesture without leaving a step', () => {
    const before = store.getState().participants;
    actions.preview(slotsFromPattern('######'));
    actions.discardPreview();
    assert.equal(store.getState().participants, before);
    assert.equal(store.getState().canUndo, false);
  });

  it('do not lose any step when undoing in the middle of a gesture', () => {
    mark('#.....');
    mark('##....');
    actions.preview(slotsFromPattern('##.###'));
    actions.undo();
    assert.equal(activeSlots(), '#.....');
    actions.undo();
    assert.equal(activeSlots(), '......');
    actions.redo();
    actions.redo();
    assert.equal(activeSlots(), '##....');
    assert.equal(store.getState().canRedo, false);
  });

  it('do not record what the calendar shows or how the finger behaves', () => {
    actions.setPaintMode(true);
    actions.showGroup();
    actions.showBlock({ start: 0, end: 2 });
    const { paintMode, view, shownBlock, canUndo } = store.getState();
    assert.deepEqual(
      { paintMode, view, shownBlock, canUndo },
      { paintMode: true, view: 'group', shownBlock: { start: 0, end: 2 }, canUndo: false },
    );
  });

  it('leave no step for a gesture that changed nothing', () => {
    const before = store.getState().participants;
    actions.checkpoint();
    actions.preview(slotsFromPattern('##....'));
    actions.preview(slotsFromPattern('......'));
    actions.checkpoint();
    assert.equal(store.getState().participants, before);
    assert.equal(store.getState().canUndo, false);
  });

  it('never modify the previous state', () => {
    const { participants } = store.getState();
    mark('..#...');
    assert.equal(patternFromSlots(participants[0].slots, 6), '......');
  });

  it('forget the history when another event starts', () => {
    mark('#.....');
    actions.startEvent(INPUT, 'Beto');
    assert.equal(store.getState().canUndo, false);
    assert.equal(actions.undo(), false);
  });
});

describe('people', () => {
  const names = () => store.getState().participants.map(({ name }) => name);
  const current = () => getEditedParticipant(store.getState())?.name;
  const idOf = (name) => store.getState().participants.find((p) => p.name === name).id;

  it('are added at the end, ready to mark their hours', () => {
    actions.showGroup();
    actions.addParticipant('Beto');
    assert.deepEqual(names(), ['Ana', 'Beto']);
    assert.equal(current(), 'Beto');
    assert.equal(activeSlots(), '......');
  });

  it('can change their name, and the same name leaves no step', () => {
    actions.renameParticipant('id-1', 'Ana María');
    assert.deepEqual(names(), ['Ana María']);
    actions.undo();
    assert.deepEqual(names(), ['Ana']);
    actions.renameParticipant('id-1', 'Ana');
    assert.equal(store.getState().canUndo, false);
  });

  it('leave their place to the next one, or to the previous one at the end', () => {
    for (const name of ['Beto', 'Cami']) actions.addParticipant(name);
    actions.showPerson(idOf('Beto'));
    assert.equal(actions.removeParticipant(idOf('Beto')), true);
    assert.equal(current(), 'Cami');
    actions.removeParticipant(idOf('Cami'));
    assert.equal(current(), 'Ana');
  });

  it('do not change who is on screen when somebody else is removed', () => {
    actions.addParticipant('Beto');
    actions.removeParticipant('id-1');
    assert.equal(current(), 'Beto');
  });

  it('are never zero', () => {
    assert.equal(actions.removeParticipant('id-1'), false);
    assert.equal(actions.removeParticipant('unknown'), false);
    assert.deepEqual(names(), ['Ana']);
  });

  it('come back with their hours when their removal is undone', () => {
    actions.addParticipant('Beto');
    mark('.##...');
    actions.showPerson('id-1');
    actions.removeParticipant(idOf('Beto'));
    actions.undo();
    assert.deepEqual(names(), ['Ana', 'Beto']);
    assert.equal(current(), 'Beto');
    assert.equal(activeSlots(), '.##...');
  });

  it('are shown when an undo changes them, so no change happens out of sight', () => {
    mark('#.....');
    actions.addParticipant('Beto');
    actions.undo();
    assert.equal(current(), 'Ana');
    actions.redo();
    assert.equal(current(), 'Beto');
    actions.undo();
    actions.undo();
    assert.equal(current(), 'Ana');
    assert.equal(activeSlots(), '......');
  });

  it('do not mix their hours if another one is chosen in the middle of a gesture', () => {
    actions.addParticipant('Beto');
    actions.preview(slotsFromPattern('###...'));
    actions.showPerson('id-1');
    assert.equal(activeSlots(), '......');
    actions.undo(); // the gesture was already a step
    assert.equal(current(), 'Beto');
    assert.equal(activeSlots(), '......');
  });
});

describe('the framed result', () => {
  it('disappears when the hours or the people change', () => {
    const block = { start: 0, end: 2 };
    actions.showBlock(block);
    assert.equal(store.getState().shownBlock, block);
    actions.addParticipant('Beto');
    assert.equal(store.getState().shownBlock, null);
    actions.showBlock(block);
    actions.undo();
    assert.equal(store.getState().shownBlock, null);
  });
});
