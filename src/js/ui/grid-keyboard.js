import { slotAt } from '../core/time.js';
import { nextCell } from './grid-navigation.js';

const KEYBOARD = 'keyboard'; // among the pointers, whose ids are numbers

/**
 * The calendar with the keyboard: arrows move, Space marks or clears, and Shift with the arrows
 * does the same with several slots.
 *
 * Only one cell is in the tab order ("roving tabindex"). With all of them, getting past the
 * calendar would take up to 672 presses.
 *
 * @param {HTMLElement} calendar
 * @param {{ store: object, gesture: object, cellAt: Function, elementOf: (slot: number) => HTMLElement }} options
 * @returns {{ reset: () => void }} reset puts the first cell in the tab order
 */
export function mountGridKeyboard(calendar, { store, gesture, cellAt, elementOf }) {
  let reachable = null; // the only cell with tabindex="0"

  function setReachable(element) {
    if (reachable !== null) reachable.tabIndex = -1;
    reachable = element;
    reachable.tabIndex = 0;
  }

  // Whatever moved the focus, a key, a click or a screen reader, Tab comes back to the same place.
  calendar.addEventListener('focusin', ({ target }) => {
    if (cellAt(target) !== null) setReachable(target);
  });

  calendar.addEventListener('keydown', (event) => {
    const cell = cellAt(event.target);
    if (cell === null) return;

    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault(); // Space scrolls the page
      if (!event.repeat && gesture.start({ pointerId: KEYBOARD, cell })) gesture.end(KEYBOARD);
      return;
    }

    const { event: meeting } = store.getState();
    const { slotsPerDay } = meeting;
    const next = nextCell(cell, event, { days: meeting.dayStarts.length, slotsPerDay });
    if (next === null) return;
    event.preventDefault(); // the arrows scroll the page
    next.slot = slotAt(meeting, next.day, next.position);

    if (event.shiftKey) {
      gesture.start({ pointerId: KEYBOARD, cell, extend: true });
      gesture.move(KEYBOARD, next);
    }
    const target = elementOf(next.slot);
    target.focus({ preventScroll: true });
    // The scroll of focus() may leave the cell half hidden behind the hours: it does not count
    // the scroll-padding of the calendar when it checks if something is already visible.
    target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });

  // The selection ends when Shift is released, or when the focus goes somewhere else and the
  // release will not be seen.
  calendar.addEventListener('keyup', ({ key }) => {
    if (key === 'Shift') gesture.end(KEYBOARD);
  });
  calendar.addEventListener('focusout', ({ relatedTarget }) => {
    if (!calendar.contains(relatedTarget)) gesture.end(KEYBOARD);
  });

  document.addEventListener('keydown', ({ key }) => {
    if (key === 'Escape') gesture.cancel();
  });

  return { reset: () => setReachable(elementOf(0)) };
}
