import { createAvailability } from '../core/availability.js';
import { createEvent } from '../core/time.js';

export const INITIAL_STATE = Object.freeze({
  event: null,
  participants: [],
  view: 'person', // 'person': the hours of activeId, to edit them. 'group': everybody together
  activeId: null,
  shownBlock: null, // the result framed in the calendar
  paintMode: false, // on a touch screen, swiping over the calendar marks instead of scrolling
  canUndo: false,
  canRedo: false,
});

/**
 * Every change of the state goes through here. If each part of the interface called setState on
 * its own, sooner or later one of them would forget to leave a step in the history.
 *
 * What can be undone is the document: the participants. Choosing what the calendar shows or how
 * the finger behaves is not a change of the document, so it leaves no step.
 *
 * @param {{ store: object, history: object, newId: () => string }} dependencies
 */
export function createActions({ store, history, newId }) {
  let beforePreview = null; // participants when the change that is being previewed started

  const set = (changes) => store.setState((state) => ({ ...state, ...changes }));
  const historyFlags = () => ({ canUndo: history.canUndo, canRedo: history.canRedo });

  /** Discards everything previewed. */
  function discardPreview() {
    if (beforePreview === null) return;
    const participants = beforePreview;
    beforePreview = null;
    set({ participants });
  }

  /** Turns everything previewed into a single step of the history. */
  function checkpoint() {
    if (beforePreview === null) return;
    if (sameAvailability(beforePreview, store.getState().participants)) {
      discardPreview(); // dragged and went back: there is nothing to undo
      return;
    }
    history.record(beforePreview);
    beforePreview = null;
    set(historyFlags());
  }

  /** Changes the participants and leaves one step in the history. */
  function commit(participants, changes) {
    checkpoint(); // if a change arrives in the middle of a preview, they are two steps
    history.record(store.getState().participants);
    set({ participants, shownBlock: null, ...changes, ...historyFlags() });
  }

  function travel(step) {
    discardPreview(); // undoing in the middle of a drag must not lose the steps before it
    const { participants, activeId } = store.getState();
    const restored = step(participants);
    if (restored === null) return false;

    // Show whoever changed. Otherwise the change could happen in a calendar that nobody sees.
    const changed = restored.filter((person) => !participants.includes(person));
    const next =
      changed.find(({ id }) => id === activeId) ??
      changed[0] ??
      restored.find(({ id }) => id === activeId) ??
      restored[0];
    set({ participants: restored, activeId: next.id, shownBlock: null, ...historyFlags() });
    return true;
  }

  return {
    /** Starts a new document, so it also forgets the history of the previous one. */
    startEvent(input, ownerName) {
      const event = createEvent(input);
      const owner = { id: newId(), name: ownerName, slots: createAvailability(event) };
      history.clear();
      beforePreview = null;
      store.setState(() => ({
        ...INITIAL_STATE,
        event,
        participants: [owner],
        activeId: owner.id,
      }));
    },

    /** Adds somebody and shows their calendar, still empty. */
    addParticipant(name) {
      const { event, participants } = store.getState();
      const person = { id: newId(), name, slots: createAvailability(event) };
      commit([...participants, person], { view: 'person', activeId: person.id });
    },

    renameParticipant(id, name) {
      const { participants } = store.getState();
      if (participants.some((p) => p.id === id && p.name === name)) return;
      commit(participants.map((p) => (p.id === id ? { ...p, name } : p)));
    },

    /** @returns {boolean} false for the last person: a meeting always has somebody */
    removeParticipant(id) {
      const { participants, activeId } = store.getState();
      const index = participants.findIndex((p) => p.id === id);
      if (index === -1 || participants.length === 1) return false;
      const rest = participants.toSpliced(index, 1);
      const neighbor = rest[Math.min(index, rest.length - 1)];
      commit(rest, { activeId: id === activeId ? neighbor.id : activeId });
      return true;
    },

    showPerson(id) {
      checkpoint();
      set({ view: 'person', activeId: id, shownBlock: null });
    },

    showGroup() {
      checkpoint();
      set({ view: 'group', shownBlock: null });
    },

    /** Frames a block in the calendar of the group. null removes the frame. */
    showBlock(shownBlock) {
      checkpoint();
      set({ view: 'group', shownBlock });
    },

    setPaintMode(paintMode) {
      set({ paintMode });
    },

    /** Shows an availability that is still changing, for example during a drag. */
    preview(slots) {
      const { participants, activeId } = store.getState();
      beforePreview ??= participants;
      set({ participants: participants.map((p) => (p.id === activeId ? { ...p, slots } : p)) });
    },

    checkpoint,
    discardPreview,

    /** @returns {boolean} false if there was nothing to undo */
    undo: () => travel(history.undo),

    /** @returns {boolean} false if there was nothing to redo */
    redo: () => travel(history.redo),
  };
}

/** A preview only changes slots, so nothing else has to be compared. */
function sameAvailability(before, after) {
  return before.every(({ slots }, i) => slots.every((value, s) => value === after[i].slots[s]));
}
