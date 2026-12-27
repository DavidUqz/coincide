/**
 * Changes the page without losing the focus. Removing, hiding or moving the element that has it
 * leaves the focus nowhere: a screen reader goes back to the top of the page.
 *
 * @param {() => void} change
 * @param {() => HTMLElement | undefined} fallback who receives the focus if its element cannot
 *   keep it. It is called after the change.
 */
export function keepFocus(change, fallback) {
  const hadFocus = document.activeElement !== document.body;
  change();
  // A hidden element keeps the focus until the browser draws the page again.
  const { activeElement } = document;
  const isLost = activeElement === document.body || activeElement.closest('[hidden]') !== null;
  if (hadFocus && isLost) fallback()?.focus();
}
