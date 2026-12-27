import { aggregateAvailability } from '../core/availability.js';
import { buildIcs, icsFileName } from '../core/ics.js';
import { findBestBlocks } from '../core/scheduler.js';
import { rangeToInstants, slotToInstant } from '../core/time.js';
import { getPeopleForSearch } from '../state/selectors.js';
import { downloadText } from './download.js';
import { formatDuration, formatLongDay, formatSlotRange } from './format.js';
import { keepFocus } from './keep-focus.js';
import { describeAttendance, explainNoResults } from './results-model.js';

const LIMIT = 5;

/** The best times for the meeting, always up to date. */
export function mountResults(section, { store, actions }) {
  const title = section.querySelector('h2');
  const list = section.querySelector('ol');
  const order = section.querySelector('#results-order');
  const empty = section.querySelector('.results-empty');
  // Always the same elements. If they were created again after each change, a button of the list
  // would lose the focus while somebody is using it.
  const items = Array.from({ length: LIMIT }, () => createItem({ store, actions }));
  list.replaceChildren(...items.map(({ element }) => element));

  // A drag can change the availability several times between two frames. Only the last one counts.
  let isScheduled = false;
  store.subscribe((state, previous) => {
    for (const { showPressed } of items) showPressed(state.shownBlock);
    const isSame = ['event', 'participants', 'holidays', 'skipHolidays'].every(
      (name) => state[name] === previous[name],
    );
    if (isSame || isScheduled) return;
    isScheduled = true;
    requestAnimationFrame(() => {
      isScheduled = false;
      // With fewer results, the one that has the focus can disappear.
      keepFocus(
        () => render(store.getState()),
        () => title,
      );
    });
  });

  function render(state) {
    const { event, participants } = state;
    if (event === null) return;
    const start = performance.now();
    const people = getPeopleForSearch(state);
    const blocks = findBestBlocks(event, people, { limit: LIMIT });
    performance.measure('results:search', { start });

    items.forEach(({ showBlock }, i) => showBlock(event, participants, blocks[i] ?? null));
    const isEmpty = blocks.length === 0;
    list.hidden = isEmpty;
    order.hidden = isEmpty;
    empty.hidden = !isEmpty;
    empty.textContent = isEmpty
      ? explainNoResults(event, people, {
          counts: aggregateAvailability(event, people),
          countsWithHolidays: aggregateAvailability(event, participants),
        })
      : '';
  }
}

function createItem({ store, actions }) {
  const element = document.createElement('li');
  const heading = document.createElement('h3');
  const day = document.createElement('span');
  const button = document.createElement('button');
  const who = document.createElement('p');
  const exportButton = document.createElement('button');
  let block = null;

  element.className = 'result';
  day.className = 'result-day';
  button.className = 'result-hours';
  button.type = 'button';
  who.className = 'result-who';
  exportButton.className = 'link-button';
  exportButton.type = 'button';
  exportButton.textContent = 'Agregar a mi calendario';
  exportButton.addEventListener('click', () => exportBlock(store.getState(), block));
  heading.append(day, ' ', button);
  element.append(heading, who, exportButton);

  const isShown = (shownBlock) => block !== null && shownBlock === block;
  const showPressed = (shownBlock) => {
    button.ariaPressed = String(isShown(shownBlock));
  };
  button.addEventListener('click', () => {
    actions.showBlock(isShown(store.getState().shownBlock) ? null : block);
  });

  function showBlock(event, participants, next) {
    block = next;
    element.hidden = block === null;
    if (block === null) return;
    const { start, end, attendeeIds } = block;
    // Not the day of the column: from another time zone, this hour can be after midnight.
    day.textContent = formatLongDay(slotToInstant(event, start));
    button.textContent = formatSlotRange(event, start, end);
    button.ariaLabel = `${button.textContent}, ver en el calendario`;
    exportButton.ariaLabel = `${exportButton.textContent}: ${day.textContent}, ${button.textContent}`;
    const attendance = describeAttendance(participants, ({ id }) => attendeeIds.includes(id));
    who.textContent = `${formatDuration(end - start)}. ${attendance}`;
  }

  return { element, showBlock, showPressed };
}

function exportBlock({ key, event, participants }, { start, end, attendeeIds }) {
  const { startsAt, endsAt } = rangeToInstants(event, start, end);
  downloadText({
    name: icsFileName(event.title),
    type: 'text/calendar;charset=utf-8',
    text: buildIcs({
      uid: `${key}-${startsAt}@coincide.daviduqz.github.io`,
      title: event.title,
      description: describeAttendance(participants, ({ id }) => attendeeIds.includes(id)),
      startsAt,
      endsAt,
      createdAt: Date.now(),
    }),
  });
}
