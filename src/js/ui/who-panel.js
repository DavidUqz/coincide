/**
 * "¿Quién eres?", for whoever opens the link of somebody else. Marking hours is the reason why
 * they received it, so the question goes before everything else.
 *
 * @param {HTMLElement} panel
 * @param {{ store: object, actions: object, addSelf: () => void, onChosen: () => void }} options
 *   addSelf opens the dialog to write a new name
 */
export function mountWhoPanel(panel, { store, actions, addSelf, onChosen }) {
  const names = panel.querySelector('#who-names');

  store.subscribe((state, previous) => {
    panel.hidden = !state.isAskingWho;
    if (panel.hidden || state.participants === previous.participants) return;
    names.replaceChildren(
      ...state.participants.map(({ id, name }) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'button';
        button.textContent = name;
        button.addEventListener('click', () => {
          actions.chooseSelf(id);
          onChosen();
        });
        return button;
      }),
    );
  });

  panel.querySelector('#who-new').addEventListener('click', addSelf);
  panel.querySelector('#who-nobody').addEventListener('click', () => {
    actions.setSelf(null);
    onChosen();
  });
}
