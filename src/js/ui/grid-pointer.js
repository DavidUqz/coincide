const EDGE = 40; // px from the visible edge of the calendar where it starts to scroll by itself
const SCROLL_STEP = 10; // px per frame

/**
 * Marks with the mouse, the finger or a pen: the same events for the three of them.
 *
 * @param {HTMLElement} calendar
 * @param {{
 *   gesture: object,
 *   cellAt: (element: Element | null) => object | null,
 *   isPainting: () => boolean, whether a finger marks instead of scrolling
 * }} options
 */
export function mountGridPointer(calendar, { gesture, cellAt, isPainting }) {
  const scroller = calendar.closest('.cal-scroller');
  let lastPoint = null;

  /** While a pointer is captured, event.target is not the element under it. */
  const cellUnder = ({ x, y }) => cellAt(document.elementFromPoint(x, y));

  calendar.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const { pointerId } = event;
    const cell = cellAt(event.target);
    const paints = event.pointerType !== 'touch' || isPainting();
    if (cell === null || !gesture.start({ pointerId, cell, paints }) || !paints) return;

    event.preventDefault();
    calendar.setPointerCapture(pointerId); // keep receiving events outside the calendar
    // With the capture the browser no longer knows which cell was pressed. Focusing it lets the
    // person continue from there with the keyboard.
    event.target.closest('[tabindex]').focus({ preventScroll: true });
    lastPoint = event;
    requestAnimationFrame(scrollNearEdges);
  });

  calendar.addEventListener('pointermove', (event) => {
    if (!gesture.isActive()) return;
    lastPoint = event;
    gesture.move(event.pointerId, cellUnder(event));
  });

  calendar.addEventListener('pointerup', ({ pointerId }) => gesture.end(pointerId));

  // The browser cancels a touch when it becomes a scroll. The capture can also be lost for reasons
  // outside the page, such as Alt+Tab. After a normal pointerup there is nothing left to cancel.
  for (const type of ['pointercancel', 'lostpointercapture']) {
    calendar.addEventListener(type, ({ pointerId }) => gesture.cancel(pointerId));
  }

  function scrollNearEdges() {
    if (!gesture.isActive()) return;
    const box = scroller.getBoundingClientRect();
    const top = Math.max(box.top, 0) + EDGE;
    const bottom = Math.min(box.bottom, window.innerHeight) - EDGE;
    const direction = lastPoint.y > bottom ? 1 : lastPoint.y < top ? -1 : 0;
    if (direction !== 0) {
      const { scrollTop } = scroller;
      scroller.scrollBy(0, direction * SCROLL_STEP);
      // At the end of the calendar, part of it may still be outside the window.
      if (scroller.scrollTop === scrollTop) window.scrollBy(0, direction * SCROLL_STEP);
      gesture.move(lastPoint.pointerId, cellUnder(lastPoint));
    }
    requestAnimationFrame(scrollNearEdges);
  }
}
