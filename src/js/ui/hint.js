import { getEditedParticipant } from '../state/selectors.js';

/**
 * The line above the calendar. It says what to do or, in the view of the group, who can at the
 * hour under the pointer: the calendar only has room for how many.
 */
export function mountHint(section, { store }) {
  const calendar = section.querySelector('.cal');
  const personHint = section.querySelector('#person-hint');
  const groupHint = section.querySelector('#group-hint');
  const instructions = groupHint.textContent;
  const whoCan = section.querySelectorAll('[data-who-can]');

  store.subscribe((state, previous) => {
    const { view, selfId } = state;
    const person = getEditedParticipant(state);
    if (person) for (const element of whoCan) writeWhoCan(element, person, selfId);
    if (view === previous.view) return;
    personHint.hidden = view === 'group';
    groupHint.hidden = view !== 'group';
    groupHint.textContent = instructions;
  });

  const describe = ({ target }) => {
    if (store.getState().view !== 'group') return;
    const label = target.closest('.cal-cell')?.ariaLabel;
    // The same words that a screen reader says, only that they start the sentence here.
    if (label) groupHint.textContent = label[0].toUpperCase() + label.slice(1);
  };
  calendar.addEventListener('pointerover', describe);
  calendar.addEventListener('focusin', describe);
  // A finger also "leaves" when it is lifted, and then the person is still reading.
  calendar.addEventListener('pointerleave', ({ pointerType }) => {
    if (pointerType === 'mouse') groupHint.textContent = instructions;
  });
}

/** 'puedes', or 'puede Ana' with the name in bold. */
function writeWhoCan(element, { id, name }, selfId) {
  if (id === selfId) {
    element.textContent = 'puedes';
    return;
  }
  const bold = document.createElement('b');
  bold.textContent = name;
  element.replaceChildren('puede ', bold);
}
