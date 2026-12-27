import { MAX_NAME_LENGTH, checkName, findNamesake } from '../core/names.js';
import { cleanText } from '../core/text.js';
import { getEditedParticipant } from '../state/selectors.js';

/**
 * Dialog to add somebody, and to rename or remove whoever is on screen.
 *
 * @param {HTMLElement} section
 * @param {{ store: object, actions: object, announce: (message: string) => void, onClose: () => void }} options
 */
export function mountPersonDialog(section, { store, actions, announce, onClose }) {
  const dialog = section.querySelector('#person-dialog');
  const form = dialog.querySelector('form');
  const input = form.elements.personName;
  const title = dialog.querySelector('h2');
  const error = dialog.querySelector('.field-error');
  const warning = dialog.querySelector('.field-warning');
  const submit = dialog.querySelector('[type="submit"]');
  const removeButton = dialog.querySelector('#remove-person');
  const editButton = section.querySelector('#edit-person');
  let editing = null; // the person who is being renamed, or null when adding somebody

  function open(person) {
    editing = person;
    title.textContent = person ? `Editar a ${person.name}` : 'Agregar a alguien';
    submit.textContent = person ? 'Guardar' : 'Agregar';
    removeButton.hidden = person === null || store.getState().participants.length === 1;
    input.value = person?.name ?? '';
    showError(false);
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
      showError(true);
      input.focus();
      return;
    }
    if (editing) actions.renameParticipant(editing.id, name);
    else actions.addParticipant(name);
    announce(editing ? 'Nombre cambiado' : `${name} ya está en la reunión`);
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
    if (checkName(cleanText(input.value)) === null) showError(false);
    warnAboutNamesake();
  });

  store.subscribe((state) => {
    const person = getEditedParticipant(state);
    editButton.hidden = person === null;
    if (person) editButton.ariaLabel = editButton.title = `Editar a ${person.name}`;
  });

  function showError(visible) {
    error.hidden = !visible;
    // Emptied as well as hidden: aria-describedby also reads hidden elements.
    error.textContent = visible ? `Escribe un nombre, de hasta ${MAX_NAME_LENGTH} caracteres.` : '';
    if (visible) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }

  function warnAboutNamesake() {
    const namesake = findNamesake(store.getState().participants, input.value, editing?.id);
    warning.textContent = namesake
      ? `Ya hay alguien que se llama ${namesake.name}. Si es otra persona, agrega su apellido para distinguirlas.`
      : '';
  }
}
