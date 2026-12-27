import { toFragment } from '../core/encoding.js';
import { formatCount, formatLongDay } from './format.js';
import { keepFocus } from './keep-focus.js';

/**
 * The meetings that are stored in this device, in the first page.
 *
 * @param {HTMLElement} section
 * @param {{ store: object, drafts: object, notify: Function }} options
 */
export function mountRecentMeetings(section, { store, drafts, notify }) {
  const title = section.querySelector('h2');
  const list = section.querySelector('ul');

  store.subscribe((state, previous) => {
    if (state.event === null && previous.event !== null) show();
  });
  show();

  function show() {
    const items = drafts.list().map(createItem);
    list.replaceChildren(...items);
    section.hidden = items.length === 0;
  }

  function createItem({ meeting, selfId }) {
    const { event, participants } = meeting;
    const item = document.createElement('li');
    const link = document.createElement('a');
    const details = document.createElement('p');
    const button = document.createElement('button');

    link.href = toFragment(meeting);
    link.textContent = event.title;
    const people = formatCount(participants.length, 'persona', 'personas');
    details.textContent = `Desde el ${formatLongDay(event.dayStarts[0])}, ${people}`;
    button.type = 'button';
    button.className = 'button';
    button.textContent = 'Borrar';
    button.ariaLabel = `Borrar «${event.title}» de este dispositivo`;
    // Without a question, because it can be undone.
    button.addEventListener('click', () => {
      drafts.remove(meeting.key);
      keepFocus(show, () => (section.hidden ? section.closest('main') : title));
      const undo = () => {
        drafts.save(meeting, selfId);
        show();
      };
      notify(`«${event.title}» ya no está en este dispositivo.`, { label: 'Deshacer', run: undo });
    });

    item.append(link, details, button);
    return item;
  }
}
