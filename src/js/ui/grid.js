import { aggregateAvailability } from '../core/availability.js';
import { SLOT_MS, dayOf, slotAt, slotInDay, slotToInstant, totalSlots } from '../core/time.js';
import { getEditedParticipant } from '../state/selectors.js';
import { groupLooks, personLooks } from './cell-looks.js';
import { formatDayParts, formatLongDay, formatTime } from './format.js';
import { createGesture } from './grid-gesture.js';
import { mountGridKeyboard } from './grid-keyboard.js';
import { mountGridPointer } from './grid-pointer.js';
import { describeAttendance } from './results-model.js';

/**
 * Draws the calendar and keeps it in sync with the store.
 *
 * Rows are times and columns are days. Times are shown in the time zone of whoever is looking.
 * It shows the hours of one person, to edit them, or how many people of the group can.
 *
 * @param {HTMLElement} section the #availability section
 * @param {{ store: object, actions: object }} options
 */
export function mountGrid(section, { store, actions }) {
  const calendar = section.querySelector('.cal');
  const scroller = section.querySelector('.cal-scroller');
  const frame = element('div', { className: 'cal-shown', ariaHidden: 'true', hidden: true });
  let cells = []; // cells[s] is the element of slot s: updating one is O(1), with no DOM search
  let labels = []; // day and hours of each cell, for screen readers
  let shown = []; // the look of each cell now, to write only what changes

  /** Position of an element in the calendar, or null if it is not a cell. */
  const cellAt = (target) => {
    const cell = target?.closest('.cal-cell');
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
    const { event, participants } = state;
    if (event === null) return;
    const person = getEditedParticipant(state);
    calendar.classList.toggle('is-painting', state.paintMode && person !== null);

    if (event !== previous.event) build(event);
    if (person !== null) {
      if (person !== getEditedParticipant(previous)) paintPerson(event, person);
    } else if (participants !== previous.participants || state.view !== previous.view) {
      paintGroup(event, participants);
    }
    if (state.shownBlock !== previous.shownBlock) showFrame(event, state.shownBlock);
  });

  function build(event) {
    const start = performance.now();
    const { dayStarts, slotsPerDay } = event;
    cells = new Array(totalSlots(event));
    labels = new Array(totalSlots(event));
    shown = new Array(totalSlots(event)).fill({});

    const rows = Array.from({ length: slotsPerDay }, (_, position) => {
      const startsHour = position % 2 === 0;
      const row = element('div', { role: 'row', className: 'cal-row' });
      row.classList.toggle('is-hour', startsHour);
      row.append(rowHeader(formatTime(slotToInstant(event, position)), startsHour));
      for (let day = 0; day < dayStarts.length; day++) {
        const slot = slotAt(event, day, position);
        const instant = slotToInstant(event, slot);
        const hours = `${formatTime(instant)} a ${formatTime(instant + SLOT_MS)}`;
        labels[slot] = `${formatLongDay(instant)}, ${hours}`;
        cells[slot] = element('div', { role: 'gridcell', className: 'cal-cell', tabIndex: -1 });
        cells[slot].dataset.slot = String(slot);
        row.append(cells[slot]);
      }
      return row;
    });

    // The CSS defines the shape of the calendar; it only needs these two numbers.
    calendar.style.setProperty('--days', String(dayStarts.length));
    calendar.style.setProperty('--slots', String(slotsPerDay));
    calendar.replaceChildren(headerRow(event), ...rows, frame);
    keyboard.reset();
    performance.measure('grid:build', { start }); // visible in the Performance tab of DevTools
  }

  function paintPerson(event, { name, slots }) {
    calendar.ariaLabel = `Disponibilidad de ${name}`;
    calendar.ariaMultiSelectable = 'true';
    calendar.ariaReadOnly = null;
    paint(personLooks(event, slots), (slot) => ({
      ariaSelected: String(slots[slot] === 1),
      ariaLabel: labels[slot],
    }));
  }

  function paintGroup(event, participants) {
    const counts = aggregateAvailability(event, participants);
    calendar.ariaLabel = 'Disponibilidad del grupo';
    calendar.ariaMultiSelectable = null;
    calendar.ariaReadOnly = 'true';
    paint(groupLooks(event, counts, participants.length), (slot) => ({
      ariaSelected: null,
      ariaLabel: `${labels[slot]}. ${describeAttendance(participants, (p) => p.slots[slot] === 1)}`,
    }));
  }

  /** Writing in the page is what costs, so each property is only written when it changes. */
  function paint(looks, ariaOf) {
    for (let slot = 0; slot < looks.length; slot++) {
      const next = { ...looks[slot], ...ariaOf(slot) };
      const last = shown[slot];
      const cell = cells[slot];
      if (next.run !== last.run) cell.dataset.run = next.run;
      if (next.level !== last.level) cell.dataset.level = next.level;
      if (next.ariaSelected !== last.ariaSelected) cell.ariaSelected = next.ariaSelected;
      if (next.ariaLabel !== last.ariaLabel) cell.ariaLabel = next.ariaLabel;
      if (next.text !== last.text || next.more !== last.more) {
        cell.replaceChildren(next.text);
        if (next.more) {
          cell.append(element('span', { className: 'cal-more', textContent: next.more }));
        }
      }
      shown[slot] = next;
    }
  }

  function showFrame(event, block) {
    frame.hidden = block === null;
    if (block === null) return;
    // The first row and the first column of the calendar are its headers.
    const column = dayOf(event, block.start) + 2;
    const row = slotInDay(event, block.start) + 2;
    frame.style.gridColumn = `${column} / ${column + 1}`;
    frame.style.gridRow = `${row} / ${row + block.end - block.start}`;

    const first = cells[block.start];
    first.focus({ preventScroll: true });
    if (!isInSight(first) || !isInSight(cells[block.end - 1])) {
      scroller.scrollIntoView({ block: 'nearest' });
      first.scrollIntoView({ block: 'center', inline: 'nearest' });
    }
  }

  /** Inside the visible part of the calendar, and not behind its headers. */
  function isInSight(cell) {
    const box = cell.getBoundingClientRect();
    const visible = scroller.getBoundingClientRect();
    const { bottom: top } = calendar.querySelector('.cal-head').getBoundingClientRect();
    const { right: left } = calendar.querySelector('.cal-time').getBoundingClientRect();
    return (
      box.top >= Math.max(top, 0) - 1 &&
      box.left >= left - 1 &&
      box.right <= visible.right + 1 &&
      box.bottom <= Math.min(visible.bottom, window.innerHeight) + 1
    );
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

function element(tag, properties) {
  return Object.assign(document.createElement(tag), properties);
}
