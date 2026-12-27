import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_PARTICIPANTS } from '../../src/js/core/participants.js';
import { INITIAL_STATE, createActions } from '../../src/js/state/actions.js';
import { createHistory } from '../../src/js/state/history.js';
import { getDocument, getEditedParticipant } from '../../src/js/state/selectors.js';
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
let clock;

beforeEach(() => {
  let ids = 0;
  clock = 1000;
  store = createStore(INITIAL_STATE);
  actions = createActions({
    store,
    history: createHistory(),
    newId: () => `id-${ids++}`,
    now: () => clock,
  });
  actions.startMeeting(INPUT, 'Ana');
});

const activeSlots = () => patternFromSlots(getEditedParticipant(store.getState()).slots, 6);

/** A gesture that ends with this availability. */
function mark(pattern) {
  actions.preview(slotsFromPattern(pattern));
  actions.checkpoint();
}

describe('actions', () => {
  it('start a meeting with its organizer, ready to edit', () => {
    const { key, event, participants, activeId, canUndo } = store.getState();
    assert.equal(key, 'id-0');
    assert.equal(event.title, 'Junta');
    assert.deepEqual(participants, [
      { id: 'id-1', name: 'Ana', slots: slotsFromPattern('......'), updatedAt: 1000 },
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
    actions.setHolidays(['Navidad']);
    actions.setSkipHolidays(false);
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

  it('forget the history when another meeting starts', () => {
    mark('#.....');
    actions.startMeeting(INPUT, 'Beto');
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

describe('the date of each version', () => {
  const person = (name) => store.getState().participants.find((p) => p.name === name);

  it('changes when a gesture ends, and only for that person', () => {
    actions.addParticipant('Beto');
    clock = 1100;
    actions.preview(slotsFromPattern('#.....'));
    assert.equal(person('Beto').updatedAt, 1000);
    actions.checkpoint();
    assert.equal(person('Beto').updatedAt, 1100);
    assert.equal(person('Ana').updatedAt, 1000);
  });

  it('is new when something is undone or redone, or the change would come back in a merge', () => {
    clock = 1100;
    mark('#.....');
    clock = 1200;
    actions.undo();
    assert.equal(person('Ana').updatedAt, 1200);
    actions.redo();
    assert.equal(person('Ana').updatedAt, 1201); // the clock says 1200 again
  });

  it('does not change for whoever an undo leaves as they were', () => {
    actions.addParticipant('Beto');
    clock = 1100;
    actions.undo();
    assert.equal(person('Ana').updatedAt, 1000);
  });
});

describe('a meeting that arrives in a link', () => {
  /** Another device that opened the same meeting. */
  function openCopy() {
    const copy = createStore(INITIAL_STATE);
    let ids = 0;
    const copyActions = createActions({
      store: copy,
      history: createHistory(),
      newId: () => `copy-${ids++}`,
      now: () => clock,
    });
    copyActions.openMeeting(getDocument(store.getState()), null);
    return { store: copy, actions: copyActions };
  }

  it('opens with the view of the group and without history', () => {
    mark('##....');
    const copy = openCopy();
    const { view, canUndo, participants, activeId } = copy.store.getState();
    assert.deepEqual([view, canUndo, activeId], ['group', false, 'id-1']);
    assert.deepEqual(participants, store.getState().participants);
  });

  it('is merged in one step that can be undone', () => {
    const copy = openCopy();
    copy.actions.addParticipant('Beto');
    copy.actions.preview(slotsFromPattern('..##..'));
    copy.actions.checkpoint();

    const result = actions.mergeMeeting(getDocument(copy.store.getState()));
    assert.deepEqual(result, { status: 'merged', added: ['Beto'], updated: [] });
    assert.equal(store.getState().participants.length, 2);
    actions.undo();
    assert.equal(store.getState().participants.length, 1);
  });

  it('reaches the same result in both sides', () => {
    actions.addParticipant('Beto');
    const copy = openCopy();
    clock = 1100;
    mark('#.....'); // Beto, here
    clock = 1200;
    copy.actions.showPerson('id-1');
    copy.actions.preview(slotsFromPattern('.....#')); // Ana, there
    copy.actions.checkpoint();

    const [here, there] = [getDocument(store.getState()), getDocument(copy.store.getState())];
    const result = actions.mergeMeeting(there);
    copy.actions.mergeMeeting(here);
    assert.deepEqual(result, { status: 'merged', added: [], updated: ['Ana'] });
    assert.deepEqual(store.getState().participants, copy.store.getState().participants);
  });

  it('leaves no step if it brings nothing new', () => {
    const before = store.getState();
    const result = actions.mergeMeeting(getDocument(openCopy().store.getState()));
    assert.deepEqual(result, { status: 'merged', added: [], updated: [] });
    assert.equal(store.getState(), before);
  });

  it('does not bring back what was undone after sharing', () => {
    mark('######');
    const shared = getDocument(store.getState());
    actions.undo();
    actions.mergeMeeting(shared);
    assert.equal(activeSlots(), '......');
  });

  it('is rejected if it is another meeting or there would be too many people', () => {
    const other = { ...getDocument(store.getState()), key: 'other' };
    assert.deepEqual(actions.mergeMeeting(other), { status: 'other-meeting' });

    const copy = openCopy();
    while (copy.actions.addParticipant('Somebody'));
    assert.equal(copy.store.getState().participants.length, MAX_PARTICIPANTS);
    actions.addParticipant('Beto');
    const before = store.getState();
    const result = actions.mergeMeeting(getDocument(copy.store.getState()));
    assert.deepEqual(result, { status: 'too-many-people' });
    assert.equal(store.getState(), before);
  });
});

describe('the order of the people', () => {
  it('is alphabetical, whoever arrives first', () => {
    const names = () => store.getState().participants.map(({ name }) => name);
    for (const name of ['Zoe', 'Ángel']) actions.addParticipant(name);
    assert.deepEqual(names(), ['Ana', 'Ángel', 'Zoe']);
    actions.renameParticipant('id-1', 'Mariana');
    assert.deepEqual(names(), ['Ángel', 'Mariana', 'Zoe']);
  });
});

describe('who the person is', () => {
  const state = () => store.getState();

  it('is the organizer in the meeting they create', () => {
    assert.deepEqual(
      [state().selfId, state().isAskingWho, state().view],
      ['id-1', false, 'person'],
    );
  });

  it('is asked in the meeting of somebody else', () => {
    actions.openMeeting(getDocument(state()), null);
    assert.deepEqual([state().selfId, state().isAskingWho, state().view], [null, true, 'group']);
    actions.chooseSelf('id-1');
    assert.deepEqual(
      [state().selfId, state().isAskingWho, state().view],
      ['id-1', false, 'person'],
    );
  });

  it('can be somebody new, or nobody', () => {
    actions.openMeeting(getDocument(state()), null);
    actions.addParticipant('Beto', { isSelf: true });
    assert.equal(state().selfId, state().activeId);
    assert.equal(state().isAskingWho, false);

    actions.openMeeting(getDocument(state()), null);
    actions.setSelf(null);
    assert.deepEqual([state().selfId, state().isAskingWho, state().view], [null, false, 'group']);
  });

  it('is asked again if they are no longer in the meeting', () => {
    actions.openMeeting(getDocument(state()), 'gone');
    assert.deepEqual([state().selfId, state().isAskingWho], [null, true]);
  });

  it('does not change when they add somebody else', () => {
    actions.addParticipant('Beto');
    assert.equal(state().selfId, 'id-1');
  });
});
