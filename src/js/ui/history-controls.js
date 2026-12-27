/** Undo and redo with buttons and with the usual keyboard shortcuts. */
export function mountHistoryControls(section, { store, actions, announce }) {
  const undoButton = section.querySelector('#undo');
  const redoButton = section.querySelector('#redo');

  const undo = () => {
    if (actions.undo()) announce('Cambio deshecho');
  };
  const redo = () => {
    if (actions.redo()) announce('Cambio rehecho');
  };
  undoButton.addEventListener('click', undo);
  redoButton.addEventListener('click', redo);

  // aria-disabled instead of disabled: a disabled button loses the focus, and whoever is undoing
  // with the keyboard would be sent back to the top of the page after the last step.
  store.subscribe(({ canUndo, canRedo }) => {
    undoButton.ariaDisabled = String(!canUndo);
    redoButton.ariaDisabled = String(!canRedo);
  });

  document.addEventListener('keydown', (event) => {
    if (!event.ctrlKey && !event.metaKey) return;
    // Inside a text field, these keys belong to the text.
    if (event.target.closest('input:not([type="radio"]), textarea, dialog')) return;
    if (store.getState().event === null) return;

    const key = event.key.toLowerCase(); // with Shift it arrives in upper case
    if (key === 'z' && !event.shiftKey) undo();
    else if (key === 'y' || (key === 'z' && event.shiftKey)) redo();
    else return;
    event.preventDefault();
  });
}
