const EDGE = 40; // px from the visible edge of the calendar where it starts to scroll by itself
const SCROLL_STEP = 10; // px per frame
const SLOP = 8; // px that a hand can move during a click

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
  let pressedAt = null; // height where the gesture started, until the pointer leaves the edges

  /** While a pointer is captured, event.target is not the element under it. */
  const cellUnder = ({ x, y }) => cellAt(document.elementFromPoint(x, y));

  calendar.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const { pointerId } = event;
    // Starting the gesture paints, and that can remove the text where the pointer is.
    const element = event.target.closest('.cal-cell');
    const cell = cellAt(element);
    const paints = event.pointerType !== 'touch' || isPainting();
    if (cell === null || !gesture.start({ pointerId, cell, paints }) || !paints) return;

    // Keep receiving events outside the calendar. The cell, and not the calendar, captures the
    // pointer because the browser gives the focus to whoever captures it: that way it is possible
    // to continue from there with the keyboard.
    element.setPointerCapture(pointerId);
    lastPoint = event;
    pressedAt = event.y;
    requestAnimationFrame(scrollNearEdges);
  });

  calendar.addEventListener('pointermove', (event) => {
    if (!gesture.isActive()) return;
    // The button was released where the page could not see it, for example out of the window.
    if (event.buttons === 0) {
      gesture.end(event.pointerId);
      event.target.releasePointerCapture(event.pointerId);
      return;
    }
    lastPoint = event;
    gesture.move(event.pointerId, cellUnder(event));
  });

  calendar.addEventListener('pointerup', ({ pointerId }) => gesture.end(pointerId));

  // The browser cancels a touch when it becomes a scroll. The capture can also be lost for reasons
  // outside the page, such as Alt+Tab. After a normal pointerup there is nothing left to cancel.
  for (const type of ['pointercancel', 'lostpointercapture']) {
    calendar.addEventListener(type, ({ pointerId }) => gesture.cancel(pointerId));
  }

  // A click on the last visible hour is near the edge too, and it is only a click. After pressing
  // there, the calendar waits until the pointer moves towards the edge.
  function scrollNearEdges() {
    if (!gesture.isActive()) return;
    const box = scroller.getBoundingClientRect();
    const top = Math.max(box.top, 0) + EDGE;
    const bottom = Math.min(box.bottom, window.innerHeight) - EDGE;
    const direction = lastPoint.y > bottom ? 1 : lastPoint.y < top ? -1 : 0;
    if (direction === 0) pressedAt = null;
    else if (pressedAt === null || (lastPoint.y - pressedAt) * direction > SLOP) scroll(direction);
    requestAnimationFrame(scrollNearEdges);
  }

  function scroll(direction) {
    const { scrollTop } = scroller;
    scroller.scrollBy(0, direction * SCROLL_STEP);
    // At the end of the calendar, part of it may still be outside the window.
    if (scroller.scrollTop === scrollTop) window.scrollBy(0, direction * SCROLL_STEP);
    gesture.move(lastPoint.pointerId, cellUnder(lastPoint));
  }
}
