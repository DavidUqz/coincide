import { countAvailable } from '../core/availability.js';
import { formatHours } from './format.js';

/**
 * Chooses whose hours the calendar shows: one person's, to edit them, or everybody's together.
 *
 * They are radio buttons, so the browser provides the arrows, the single stop in the tab order
 * and what screen readers say ("Ana, 2 de 5").
 *
 * @param {HTMLElement} section
 * @param {{ store: object, actions: object }} options
 * @returns {{ focusCurrent: () => void }}
 */
export function mountPeople(section, { store, actions }) {
  const list = section.querySelector('.people');
  const everybody = list.querySelector('[value="group"]');
  const chips = new Map(); // id → elements of each person

  // The value of a person's radio starts with "person:", so no id can collide with "group".
  list.addEventListener('change', ({ target }) => {
    if (target === everybody) actions.showGroup();
    else actions.showPerson(target.value.slice('person:'.length));
  });

  store.subscribe((state, previous) => {
    const { participants, selfId, view, activeId } = state;
    const hadFocus = list.contains(document.activeElement);
    if (participants !== previous.participants || selfId !== previous.selfId) {
      update(participants, selfId);
    }
    const current = view === 'group' ? everybody : chips.get(activeId)?.radio;
    if (current) current.checked = true;
    // Undoing can remove or move the person that has the focus, and both things lose it.
    if (hadFocus && !list.contains(document.activeElement)) current?.focus();
  });

  /** Reuses the elements of whoever was already there: replacing them would lose the focus. */
  function update(participants, selfId) {
    const ids = new Set(participants.map(({ id }) => id));
    for (const [id, { chip }] of chips) {
      if (ids.has(id)) continue;
      chip.remove();
      chips.delete(id);
    }

    let last = everybody.closest('.chip');
    for (const { id, name, slots } of participants) {
      if (!chips.has(id)) chips.set(id, createChip(id));
      const { chip, nameLabel, hoursLabel } = chips.get(id);
      nameLabel.textContent = id === selfId ? `${name} (tú)` : name;
      hoursLabel.textContent = formatHours(countAvailable(slots));
      if (last.nextElementSibling !== chip) last.after(chip);
      last = chip;
    }
  }

  function createChip(id) {
    const chip = everybody.closest('.chip').cloneNode(true);
    const radio = chip.querySelector('input');
    const [nameLabel, hoursLabel] = [element('chip-name'), element('chip-hours')];
    radio.value = `person:${id}`;
    radio.checked = false;
    chip.replaceChildren(radio, nameLabel, ' ', hoursLabel);
    return { chip, radio, nameLabel, hoursLabel };
  }

  return {
    focusCurrent: () => list.querySelector('input:checked').focus(),
  };
}

function element(className) {
  return Object.assign(document.createElement('span'), { className });
}
