/**
 * Announces short messages to screen readers through a live region.
 *
 * A live region only speaks when its text changes, so repeating the same message ("Cambio
 * deshecho" twice in a row) would be silent. Emptying it first makes every message a change.
 */
export function createAnnouncer(region) {
  return (message) => {
    region.textContent = '';
    requestAnimationFrame(() => {
      region.textContent = message;
    });
  };
}
