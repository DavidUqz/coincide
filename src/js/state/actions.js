import { createAvailability, setRange } from '../core/availability.js';
import { createEvent } from '../core/time.js';
import { getActiveParticipant } from './selectors.js';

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
  const withHistory = (state) => ({
    ...state,
    canUndo: history.canUndo,
    canRedo: history.canRedo,
  });

  /** Changes the participants and leaves one step in the history. */
  function commit(participants) {
    history.record(store.getState().participants);
    store.setState((state) => withHistory({ ...state, participants }));
  }

  function withActiveSlots(slots) {
    const { participants, activeId } = store.getState();
    return participants.map((p) => (p.id === activeId ? { ...p, slots } : p));
  }

  function travel(step) {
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
      store.setState(() => ({
        ...INITIAL_STATE,
        event,
        participants: [owner],
        activeId: owner.id,
      }));
    },

    toggleSlot(slot) {
      const { event } = store.getState();
      const { slots } = getActiveParticipant(store.getState());
      commit(withActiveSlots(setRange(event, slots, slot, slot + 1, 1 - slots[slot])));
    },

    /** Shows an availability that is still changing, for example during a drag. */
    preview(slots) {
      store.setState((state) => ({ ...state, participants: withActiveSlots(slots) }));
    },

    /** Turns everything previewed since `before` into a single step of the history. */
    checkpoint(before) {
      if (before === store.getState().participants) return;
      history.record(before);
      store.setState(withHistory);
    },

    /** Discards everything previewed since `before`. */
    restore(before) {
      store.setState((state) => ({ ...state, participants: before }));
    },

    setPaintMode(paintMode) {
      store.setState((state) => ({ ...state, paintMode }));
    },

    /** @returns {boolean} false if there was nothing to undo */
    undo: () => travel(history.undo),

    /** @returns {boolean} false if there was nothing to redo */
    redo: () => travel(history.redo),
  };
}
