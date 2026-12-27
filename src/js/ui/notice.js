/**
 * Messages that everybody has to see, at the top of the page. The region is always there and only
 * its content changes: screen readers do not announce a region that has just appeared.
 *
 * @param {HTMLElement} region with role="status"
 * @returns {(message: string) => () => void} shows a message, and returns how to remove it
 */
export function createNotifier(region) {
  return (message) => {
    const notice = document.createElement('div');
    const text = document.createElement('p');
    const button = document.createElement('button');
    const dismiss = () => notice.remove();

    notice.className = 'notice';
    text.textContent = message;
    button.className = 'button';
    button.type = 'button';
    button.textContent = 'Entendido';
    button.addEventListener('click', dismiss);
    notice.append(text, button);
    region.replaceChildren(notice);
    return dismiss;
  };
}
