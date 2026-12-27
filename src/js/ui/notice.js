import { keepFocus } from './keep-focus.js';

/**
 * Messages that everybody has to see, at the top of the page. The region is always there and only
 * its content changes: screen readers do not announce a region that has just appeared.
 *
 * @param {HTMLElement} region with role="status"
 * @returns {(message: string, action?: { label: string, run: () => void }) => void}
 */
export function createNotifier(region) {
  return (message, action) => {
    const notice = document.createElement('div');
    const text = document.createElement('p');
    const buttons = document.createElement('div');
    const addButton = (label, run) => {
      const button = document.createElement('button');
      button.className = 'button';
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', () => {
        const close = () => {
          notice.remove();
          run?.();
        };
        keepFocus(close, () => region.closest('main'));
      });
      buttons.append(button);
    };

    notice.className = 'notice';
    buttons.className = 'button-group';
    text.textContent = message;
    if (action) addButton(action.label, action.run);
    addButton('Entendido');
    notice.append(text, buttons);
    region.replaceChildren(notice);
  };
}
