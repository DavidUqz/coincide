import { findFragment, fromFragment, toFragment } from '../core/encoding.js';
import { DecodeError } from '../core/errors.js';
import { getDocument } from '../state/selectors.js';
import { describeMerge, linkMessage } from './messages.js';

/** Discord and Messenger do not accept longer messages. See docs/adr/0008. */
const LONG_LINK = 2000;

/**
 * Sends the meeting to the others and receives their copies.
 *
 * @param {HTMLElement} view
 * @param {{ store: object, actions: object, notify: (message: string) => void }} options
 */
export function mountShareDialog(view, { store, actions, notify }) {
  const dialog = view.querySelector('#share-dialog');
  const linkInput = dialog.querySelector('#shareLink');
  const warning = dialog.querySelector('#shareLink-warning');
  const status = dialog.querySelector('[role="status"]');
  const nativeShare = dialog.querySelector('#native-share');
  const form = dialog.querySelector('form');
  const received = form.elements.receivedLink;
  const error = form.querySelector('.field-error');

  view.querySelector('#share').addEventListener('click', () => {
    const fragment = toFragment(getDocument(store.getState()));
    linkInput.value = `${location.origin}${location.pathname}${fragment}`;
    const { length } = linkInput.value;
    warning.textContent =
      length > LONG_LINK
        ? `El enlace mide ${length} caracteres y algunas apps no aceptan tantos. Revisa que llegue completo.`
        : '';
    status.textContent = '';
    form.reset();
    showError('');
    dialog.showModal();
  });
  dialog.querySelector('#close-share').addEventListener('click', () => dialog.close());
  linkInput.addEventListener('focus', () => linkInput.select());

  dialog.querySelector('#copy-link').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(linkInput.value);
      status.textContent = 'Enlace copiado. Pégalo en el chat de tu grupo.';
    } catch {
      // The browser may not allow it, for example inside another app.
      linkInput.focus();
      status.textContent = 'Tu navegador no dejó copiarlo. Copia el texto seleccionado.';
    }
  });

  // On a computer the menu of the system adds little to copying. On a phone it is the usual way.
  nativeShare.hidden = !navigator.share || !matchMedia('(pointer: coarse)').matches;
  nativeShare.addEventListener('click', async () => {
    const { title } = store.getState().event;
    try {
      await navigator.share({
        title,
        text: `Marca tus horas para «${title}»`,
        url: linkInput.value,
      });
    } catch (reason) {
      if (reason.name !== 'AbortError') throw reason; // closing the menu is not a problem
    }
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    let meeting;
    try {
      meeting = fromFragment(findFragment(received.value));
    } catch (reason) {
      if (!(reason instanceof DecodeError)) throw reason;
      showError(linkMessage(reason.code));
      return;
    }
    if (meeting === null) {
      showError('Pega aquí el enlace completo que te mandaron.');
      return;
    }
    const result = actions.mergeMeeting(meeting);
    if (result.status !== 'merged') {
      showError(describeMerge(result));
      return;
    }
    dialog.close();
    notify(describeMerge(result));
  });
  received.addEventListener('input', () => showError(''));

  function showError(message) {
    // Emptied as well as hidden: aria-describedby also reads hidden elements.
    error.textContent = message;
    error.hidden = message === '';
    if (message === '') {
      received.removeAttribute('aria-invalid');
      return;
    }
    received.setAttribute('aria-invalid', 'true');
    received.focus();
  }
}
