/** Toggle for touch screens: swiping marks slots instead of scrolling. See docs/adr/0005. */
export function mountPaintMode(button, { store, actions }) {
  button.addEventListener('click', () => actions.setPaintMode(!store.getState().paintMode));
  store.subscribe(({ paintMode, view }) => {
    button.ariaPressed = String(paintMode);
    button.hidden = view === 'group'; // nothing to mark there
  });
}
