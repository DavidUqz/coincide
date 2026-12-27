import { setRect } from '../core/availability.js';
import { getEditedParticipant } from '../state/selectors.js';
import { IDLE, dragTransition } from './drag-machine.js';

/**
 * Runs the effects of the drag machine over the availability of the active person. The pointer
 * and the keyboard share the same gesture, so there is never more than one at a time.
 *
 * @param {{ store: object, actions: object }} options
 */
export function createGesture({ store, actions }) {
  let state = IDLE;
  let base = null; // availability before the gesture
  let last = { slot: null, value: null }; // where the previous gesture ended and what it wrote

  function send(input) {
    const result = dragTransition(state, input);
    state = result.state;
    for (const effect of result.effects) run(effect);
  }

  function run({ type, from, to, value }) {
    if (type === 'commit') return actions.checkpoint();
    if (type === 'revert') return actions.discardPreview();
    last = { slot: to.slot, value };
    // Always computed from the state before the gesture. If the rectangle grows and then shrinks,
    // the cells that are left out recover their original value.
    const rect = {
      fromDay: from.day,
      toDay: to.day,
      fromSlot: from.position,
      toSlot: to.position,
    };
    return actions.preview(setRect(store.getState().event, base, rect, value));
  }

  // With two fingers it is possible to choose another person in the middle of a gesture. Without
  // this, the rest of the gesture would write the hours of the first person over the second one.
  store.subscribe((now, previous) => {
    if (getEditedParticipant(now)?.id !== getEditedParticipant(previous)?.id) state = IDLE;
  });

  return {
    isActive: () => state !== IDLE,

    /**
     * Writes the opposite of the first cell: starting over a marked one clears. With `extend`, a
     * gesture that starts where the previous one ended goes on writing the same.
     *
     * @returns {boolean} false if there is another gesture, or nobody to edit
     */
    start({ pointerId, cell, paints = true, extend = false }) {
      const participant = getEditedParticipant(store.getState());
      if (state !== IDLE || participant === null) return false;
      base = participant.slots;
      const current = base[cell.slot];
      const goesOn = extend && last.slot === cell.slot && last.value === current;
      send({ type: 'down', pointerId, cell, paints, value: goesOn ? current : 1 - current });
      return true;
    },

    move: (pointerId, cell) => send({ type: 'move', pointerId, cell }),
    end: (pointerId) => send({ type: 'up', pointerId }),
    cancel: (pointerId = state.pointerId) => send({ type: 'cancel', pointerId }),
  };
}
