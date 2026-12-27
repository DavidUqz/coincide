import { matchHolidays } from '../core/holidays.js';
import { formatIsoDate, formatLongDay } from './format.js';

/**
 * Asks which days of the meeting are holidays, and lets the person decide if they count.
 *
 * @param {HTMLElement} section the results
 * @param {{ store: object, actions: object, getHolidays: (year: number) => Promise<object> }} options
 */
export function mountHolidays(section, { store, actions, getHolidays }) {
  const panel = section.querySelector('#holidays');
  const list = section.querySelector('#holidays-list');
  const checkbox = section.querySelector('#skip-holidays');
  const failure = section.querySelector('#holidays-failure');

  checkbox.addEventListener('change', () => actions.setSkipHolidays(checkbox.checked));

  store.subscribe((state, previous) => {
    if (state.event !== previous.event) {
      failure.hidden = true;
      if (state.event !== null) ask(state.event);
    }
    if (state.holidays !== previous.holidays) show(state);
    checkbox.checked = state.skipHolidays;
  });

  async function ask(event) {
    const dates = event.dayStarts.map(formatIsoDate);
    const years = [...new Set(dates.map((date) => Number(date.slice(0, 4))))]; // one or two
    const answers = await Promise.all(years.map(getHolidays));
    // While the network answered, another meeting may have been opened.
    if (store.getState().event !== event) return;

    failure.hidden = answers.every(({ source }) => source !== 'none');
    const holidays = answers.flatMap((answer) => answer.holidays);
    actions.setHolidays(matchHolidays(dates, holidays));
  }

  function show({ event, holidays }) {
    const items = holidays.flatMap((name, day) => {
      if (name === null) return [];
      const item = document.createElement('li');
      item.textContent = `${formatLongDay(event.dayStarts[day])}: ${name}`;
      return [item];
    });
    panel.hidden = items.length === 0;
    list.replaceChildren(...items);
  }
}
