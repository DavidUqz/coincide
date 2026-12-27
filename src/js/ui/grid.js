import { SLOT_MS, dayOf, slotAt, slotInDay, slotToInstant, totalSlots } from '../core/time.js';
import { getActiveParticipant } from '../state/selectors.js';
import { formatDayParts, formatLongDay, formatTime } from './format.js';
import { createGesture } from './grid-gesture.js';
import { mountGridKeyboard } from './grid-keyboard.js';
import { mountGridPointer } from './grid-pointer.js';
import { findRuns } from './runs.js';

/**
 * Draws the calendar and keeps it in sync with the store.
 *
 * Rows are times and columns are days. Times are shown in the time zone of whoever is looking.
 *
 * @param {HTMLElement} section the #availability section
 * @param {{ store: object, actions: object }} options
 */
export function mountGrid(section, { store, actions }) {
  const calendar = section.querySelector('.cal');
  let cells = []; // cells[s] is the element of slot s: updating one is O(1), with no DOM search
  let painted = []; // what each cell shows now, to write only what changes

  /** Position of an element in the calendar, or null if it is not a cell. */
  const cellAt = (element) => {
    const cell = element?.closest('.cal-cell');
    if (!cell || !calendar.contains(cell)) return null;
    const slot = Number(cell.dataset.slot);
    const { event } = store.getState();
    return { slot, day: dayOf(event, slot), position: slotInDay(event, slot) };
  };
  const elementOf = (slot) => cells[slot];
  const gesture = createGesture({ store, actions });
  const isPainting = () => store.getState().paintMode;
  mountGridPointer(calendar, { gesture, cellAt, isPainting });
  const keyboard = mountGridKeyboard(calendar, { store, gesture, cellAt, elementOf });

  store.subscribe((state, previous) => {
    calendar.classList.toggle('is-painting', state.paintMode);
    if (state.event === null) return;
    if (state.event !== previous.event) build(state.event);

    const participant = getActiveParticipant(state);
    if (participant === null) return;
    if (participant.name !== getActiveParticipant(previous)?.name) {
      calendar.setAttribute('aria-label', `Disponibilidad de ${participant.name}`);
    }
    if (participant.slots !== getActiveParticipant(previous)?.slots) {
      paint(state.event, participant.slots);
    }
  });

  function build(event) {
    const start = performance.now();
    const { dayStarts, slotsPerDay } = event;
    cells = new Array(totalSlots(event));
    painted = new Array(totalSlots(event)).fill('');

    const rows = Array.from({ length: slotsPerDay }, (_, position) => {
      const startsHour = position % 2 === 0;
      const row = element('div', { role: 'row', className: 'cal-row' });
      row.classList.toggle('is-hour', startsHour);
      row.append(rowHeader(formatTime(slotToInstant(event, position)), startsHour));
      for (let day = 0; day < dayStarts.length; day++) {
        const slot = slotAt(event, day, position);
        cells[slot] = cellOf(event, slot);
        row.append(cells[slot]);
      }
      return row;
    });

    // The CSS defines the shape of the calendar; it only needs these two numbers.
    calendar.style.setProperty('--days', String(dayStarts.length));
    calendar.style.setProperty('--slots', String(slotsPerDay));
    calendar.replaceChildren(headerRow(event), ...rows);
    keyboard.reset();
    performance.measure('grid:build', { start }); // visible in the Performance tab of DevTools
  }

  function paint(event, slots) {
    // For each cell, its part of the run and, in the first one, the hours of the whole run.
    const next = new Array(slots.length).fill('');
    for (const { start, end } of findRuns(slots, event.slotsPerDay)) {
      next.fill('middle', start, end);
      next[end - 1] = 'end';
      next[start] = `${end - start === 1 ? 'only' : 'start'}|${runLabel(event, start, end)}`;
    }

    for (let s = 0; s < next.length; s++) {
      if (next[s] === painted[s]) continue;
      const [part, label = ''] = next[s].split('|');
      cells[s].ariaSelected = String(part !== '');
      cells[s].dataset.run = part;
      cells[s].textContent = label;
    }
    painted = next;
  }
}

function headerRow(event) {
  const row = element('div', { role: 'row', className: 'cal-row cal-head' });
  const corner = element('div', { role: 'columnheader', className: 'cal-corner' });
  corner.append(element('span', { className: 'visually-hidden', textContent: 'Hora' }));

  const firstTime = formatTime(event.dayStarts[0]);
  const days = event.dayStarts.map((instant) => {
    const { weekday, day, month } = formatDayParts(instant);
    const header = element('div', { role: 'columnheader', className: 'cal-day' });
    header.ariaLabel = formatLongDay(instant);
    header.append(
      element('span', { className: 'cal-weekday', textContent: weekday }),
      element('span', { className: 'cal-number', textContent: day }),
      element('span', { className: 'cal-month', textContent: month }),
    );
    // With a change of clocks in the middle, some days do not start at the time of the first row.
    const time = formatTime(instant);
    if (time !== firstTime) {
      header.append(element('span', { className: 'cal-shift', textContent: `desde ${time}` }));
      header.ariaLabel += `, empieza a las ${time}`;
    }
    return header;
  });

  row.append(corner, ...days);
  return row;
}

function rowHeader(time, startsHour) {
  const header = element('div', { role: 'rowheader', className: 'cal-time' });
  const label = element('span', { textContent: time });
  // Half hours are only read aloud: writing all of them would make the hours hard to find.
  label.classList.toggle('visually-hidden', !startsHour);
  header.append(label);
  return header;
}

function cellOf(event, slot) {
  const instant = slotToInstant(event, slot);
  const cell = element('div', { role: 'gridcell', className: 'cal-cell', tabIndex: -1 });
  cell.dataset.slot = String(slot);
  cell.ariaSelected = 'false';
  cell.ariaLabel = `${formatLongDay(instant)}, ${formatTime(instant)} a ${formatTime(instant + SLOT_MS)}`;
  return cell;
}

function runLabel(event, start, end) {
  const startsAt = slotToInstant(event, start);
  return `${formatTime(startsAt)} a ${formatTime(startsAt + (end - start) * SLOT_MS)}`;
}

function element(tag, properties) {
  return Object.assign(document.createElement(tag), properties);
}
