import { createAvailability } from '../core/availability.js';
import { createEvent } from '../core/time.js';

export const INITIAL_STATE = Object.freeze({
  event: null,
  participants: [],
  activeId: null, // who is being edited
  paintMode: false, // on a touch screen, swiping over the calendar marks instead of scrolling
  canUndo: false,
  canRedo: false,
});

/**
 * Every change of the state goes through here. If each part of the interface called setState on
 * its own, sooner or later one of them would forget to leave a step in the history.
 *
 * What can be undone is the document: the participants. Choosing who is being edited or how the
 * finger behaves is not a change of the document, so it leaves no step.
 *
 * @param {{ store: object, history: object, newId: () => string }} dependencies
 */
export function createActions({ store, history, newId }) {
  let beforePreview = null; // participants when the change that is being previewed started

  const withHistory = (state) => ({
    ...state,
    canUndo: history.canUndo,
    canRedo: history.canRedo,
  });

  /** Discards everything previewed. */
  function discardPreview() {
    if (beforePreview === null) return;
    const participants = beforePreview;
    beforePreview = null;
    store.setState((state) => ({ ...state, participants }));
  }

  function travel(step) {
    discardPreview(); // undoing in the middle of a drag must not lose the steps before it
    const { participants } = store.getState();
    const restored = step(participants);
    if (restored === null) return false;
    store.setState((state) =>
      withHistory({
        ...state,
        participants: restored,
        // The step may have added or removed the person who was being edited.
        activeId: restored.some(({ id }) => id === state.activeId)
          ? state.activeId
          : (restored[0]?.id ?? null),
      }),
    );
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

    /** Shows an availability that is still changing, for example during a drag. */
    preview(slots) {
      beforePreview ??= store.getState().participants;
      store.setState((state) => ({
        ...state,
        participants: state.participants.map((p) =>
          p.id === state.activeId ? { ...p, slots } : p,
        ),
      }));
    },

    /** Turns everything previewed into a single step of the history. */
    checkpoint() {
      if (beforePreview === null) return;
      if (sameAvailability(beforePreview, store.getState().participants)) {
        discardPreview(); // dragged and went back: there is nothing to undo
        return;
      }
      history.record(beforePreview);
      beforePreview = null;
      store.setState(withHistory);
    },

    discardPreview,

    setPaintMode(paintMode) {
      store.setState((state) => ({ ...state, paintMode }));
    },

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
