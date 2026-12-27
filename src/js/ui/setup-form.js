import { MAX_DAYS } from '../core/time.js';
import { formatCount, formatDuration } from './format.js';
import { setupMessage } from './messages.js';
import { DURATIONS, FIELD_ORDER, validateSetup } from './setup-model.js';

const DEFAULTS = { days: '7', startHour: '8', endHour: '22', minDuration: '60', minAttendees: '2' };

/**
 * @param {HTMLFormElement} form
 * @param {{ onCreate: (setup: { input: object, ownerName: string }) => void, today: () => Date }} options
 */
export function mountSetupForm(form, { onCreate, today }) {
  const summary = form.querySelector('.error-summary');
  const summaryList = summary.querySelector('ul');

  fillSelect(form.elements.days, range(1, MAX_DAYS), (n) => formatCount(n, 'día', 'días'));
  fillSelect(form.elements.startHour, range(0, 23), formatHour);
  fillSelect(form.elements.endHour, range(1, 24), formatHour);
  fillSelect(form.elements.minDuration, DURATIONS, (minutes) => formatDuration(minutes / 30));

  const todayText = toDateInputValue(today());
  form.elements.startDate.min = todayText;
  form.elements.startDate.value = todayText;
  for (const [name, value] of Object.entries(DEFAULTS)) form.elements[name].value = value;

  const read = () => validateSetup(Object.fromEntries(new FormData(form)));

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const setup = read();
    showErrors(setup.issues);
    if (setup.ok) onCreate(setup);
    else summary.focus();
  });

  // Reward early, punish late: an error disappears as soon as it is fixed, but new errors only
  // appear when the form is sent. Nobody likes to be corrected while still typing.
  form.addEventListener('input', () => {
    if (summary.hidden) return;
    const { issues } = read();
    showErrors(issues.filter(({ field }) => form.elements[field].ariaInvalid === 'true'));
  });

  function showErrors(issues) {
    const messages = new Map(issues.map((issue) => [issue.field, setupMessage(issue)]));

    for (const field of FIELD_ORDER) {
      const message = messages.get(field);
      const error = form.querySelector(`#${field}-error`);
      // Emptied as well as hidden: aria-describedby also reads hidden elements.
      error.textContent = message ?? '';
      error.hidden = message === undefined;
      if (message === undefined) form.elements[field].removeAttribute('aria-invalid');
      else form.elements[field].setAttribute('aria-invalid', 'true');
    }

    summaryList.replaceChildren(...[...messages].map(([field, text]) => summaryItem(field, text)));
    summary.hidden = messages.size === 0;
  }

  function summaryItem(field, text) {
    const link = document.createElement('a');
    link.href = `#${field}`;
    link.textContent = text;
    link.addEventListener('click', (event) => {
      event.preventDefault(); // the fragment of the URL belongs to the shared link
      form.elements[field].focus({ preventScroll: true });
      form.querySelector(`[data-field="${field}"]`).scrollIntoView({ block: 'center' });
    });
    const item = document.createElement('li');
    item.append(link);
    return item;
  }
}

function fillSelect(select, values, label) {
  select.replaceChildren(...values.map((value) => new Option(label(value), String(value))));
}

function range(first, last) {
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

const twoDigits = (number) => String(number).padStart(2, '0');

function formatHour(hour) {
  return hour === 24 ? '24:00 (medianoche)' : `${twoDigits(hour)}:00`;
}

/** toISOString() would give the date in UTC: from 18:00 on, tomorrow for most of Mexico. */
function toDateInputValue(date) {
  return [date.getFullYear(), twoDigits(date.getMonth() + 1), twoDigits(date.getDate())].join('-');
}
