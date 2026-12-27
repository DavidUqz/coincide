import { setRect } from '../core/availability.js';
import { getActiveParticipant } from '../state/selectors.js';
import { IDLE, dragTransition } from './drag-machine.js';

const EDGE = 40; // px from the visible edge of the calendar where it starts to scroll by itself
const SCROLL_STEP = 10; // px per frame

/**
 * Connects the pointer (mouse, finger or pen) to the drag machine and runs its effects.
 *
 * @param {HTMLElement} calendar
 * @param {{ store: object, actions: object, cellAt: (element: Element | null) => object | null }} options
 */
export function mountGridPointer(calendar, { store, actions, cellAt }) {
  const scroller = calendar.closest('.cal-scroller');
  let state = IDLE;
  let base = null; // availability before the gesture
  let before = null; // participants before the gesture, for the history
  let lastPoint = null;

  function send(input) {
    const result = dragTransition(state, input);
    state = result.state;
    for (const effect of result.effects) runEffect(effect);
  }

  function runEffect({ type, from, to, value }) {
    if (type === 'commit') return actions.checkpoint(before);
    if (type === 'revert') return actions.restore(before);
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

  /** While a pointer is captured, event.target is not the element under it. */
  const cellUnder = ({ x, y }) => cellAt(document.elementFromPoint(x, y));

  calendar.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const participant = getActiveParticipant(store.getState());
    const cell = cellAt(event.target);
    if (!participant || !cell || state !== IDLE) return;

    base = participant.slots;
    before = store.getState().participants;
    const paints = event.pointerType !== 'touch' || store.getState().paintMode;
    send({
      type: 'down',
      pointerId: event.pointerId,
      cell,
      cellValue: base[cell.slot],
      paints,
    });
    if (paints) {
      event.preventDefault(); // no text selection
      calendar.setPointerCapture(event.pointerId); // keep receiving events outside the calendar
      lastPoint = event;
      requestAnimationFrame(scrollNearEdges);
    }
  });

  calendar.addEventListener('pointermove', (event) => {
    if (state === IDLE) return;
    lastPoint = event;
    send({ type: 'move', pointerId: event.pointerId, cell: cellUnder(event) });
  });

  calendar.addEventListener('pointerup', ({ pointerId }) => send({ type: 'up', pointerId }));

  // The browser cancels a touch when it becomes a scroll. The capture can also be lost for reasons
  // outside the page, such as Alt+Tab. After a normal pointerup the machine is idle and ignores it.
  for (const type of ['pointercancel', 'lostpointercapture']) {
    calendar.addEventListener(type, ({ pointerId }) => send({ type: 'cancel', pointerId }));
  }

  document.addEventListener('keydown', ({ key }) => {
    if (key === 'Escape' && state !== IDLE) send({ type: 'cancel', pointerId: state.pointerId });
  });

  function scrollNearEdges() {
    if (state === IDLE) return;
    const box = scroller.getBoundingClientRect();
    const top = Math.max(box.top, 0) + EDGE;
    const bottom = Math.min(box.bottom, window.innerHeight) - EDGE;
    const direction = lastPoint.y > bottom ? 1 : lastPoint.y < top ? -1 : 0;
    if (direction !== 0) {
      const { scrollTop } = scroller;
      scroller.scrollBy(0, direction * SCROLL_STEP);
      // At the end of the calendar, part of it may still be outside the window.
      if (scroller.scrollTop === scrollTop) window.scrollBy(0, direction * SCROLL_STEP);
      send({ type: 'move', pointerId: state.pointerId, cell: cellUnder(lastPoint) });
    }
    requestAnimationFrame(scrollNearEdges);
  }
}
