import { MAX_NAME_LENGTH, checkName, findNamesake } from '../core/names.js';
import { MAX_PARTICIPANTS } from '../core/participants.js';
import { cleanText } from '../core/text.js';
import { getEditedParticipant } from '../state/selectors.js';

/**
 * Dialog to add somebody, and to rename or remove whoever is on screen.
 *
 * @param {HTMLElement} section
 * @param {{ store: object, actions: object, announce: (message: string) => void, onClose: () => void }} options
 * @returns {{ addSelf: () => void }}
 */
export function mountPersonDialog(section, { store, actions, announce, onClose }) {
  const dialog = section.querySelector('#person-dialog');
  const form = dialog.querySelector('form');
  const { personName: input, isSelf } = form.elements;
  const title = dialog.querySelector('h2');
  const error = dialog.querySelector('.field-error');
  const warning = dialog.querySelector('.field-warning');
  const submit = dialog.querySelector('[type="submit"]');
  const removeButton = dialog.querySelector('#remove-person');
  const editButton = section.querySelector('#edit-person');
  let editing = null; // the person who is being renamed, or null when adding somebody

  function open(person, { asSelf = false } = {}) {
    const { participants, selfId } = store.getState();
    editing = person;
    title.textContent = person ? `Editar a ${person.name}` : 'Agregar a alguien';
    if (asSelf) title.textContent = 'Agrégate a la reunión';
    submit.textContent = person ? 'Guardar' : 'Agregar';
    removeButton.hidden = person === null || participants.length === 1;
    input.value = person?.name ?? '';
    isSelf.checked = asSelf || (person !== null && person.id === selfId);
    showError('');
    warnAboutNamesake();
    dialog.showModal();
    input.select();
  }

  section.querySelector('#add-person').addEventListener('click', () => open(null));
  editButton.addEventListener('click', () => open(getEditedParticipant(store.getState())));
  dialog.querySelector('#cancel-person').addEventListener('click', () => dialog.close());

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = cleanText(input.value);
    if (checkName(name) !== null) {
      showError(`Escribe un nombre, de hasta ${MAX_NAME_LENGTH} caracteres.`);
      return;
    }
    if (editing) {
      actions.renameParticipant(editing.id, name);
      const wasSelf = store.getState().selfId === editing.id;
      if (isSelf.checked !== wasSelf) actions.setSelf(isSelf.checked ? editing.id : null);
    } else if (!actions.addParticipant(name, { isSelf: isSelf.checked })) {
      showError(`La reunión ya tiene ${MAX_PARTICIPANTS} personas. En un enlace no caben más.`);
      return;
    }
    announce(editing ? 'Cambios guardados' : `${name} ya está en la reunión`);
    dialog.close();
    onClose();
  });

  // No confirmation: it can be undone, and a question before every action teaches to answer
  // "yes" without reading.
  removeButton.addEventListener('click', () => {
    actions.removeParticipant(editing.id);
    announce(`${editing.name} ya no está en la reunión. Control con Z lo deshace.`);
    dialog.close();
    onClose();
  });

  input.addEventListener('input', () => {
    if (checkName(cleanText(input.value)) === null) showError('');
    warnAboutNamesake();
  });

  store.subscribe((state) => {
    const person = getEditedParticipant(state);
    editButton.hidden = person === null;
    if (person) editButton.ariaLabel = editButton.title = `Editar a ${person.name}`;
  });

  function showError(message) {
    // Emptied as well as hidden: aria-describedby also reads hidden elements.
    error.textContent = message;
    error.hidden = message === '';
    if (message === '') {
      input.removeAttribute('aria-invalid');
      return;
    }
    input.setAttribute('aria-invalid', 'true');
    input.focus();
  }

  function warnAboutNamesake() {
    const namesake = findNamesake(store.getState().participants, input.value, editing?.id);
    warning.textContent = namesake
      ? `Ya hay alguien que se llama ${namesake.name}. Si es otra persona, agrega su apellido para distinguirlas.`
      : '';
  }

  return { addSelf: () => open(null, { asSelf: true }) };
}
