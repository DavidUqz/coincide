import { aggregateAvailability } from '../core/availability.js';
import { SLOT_MS, dayOf, slotAt, slotInDay, slotToInstant, totalSlots } from '../core/time.js';
import { getEditedParticipant } from '../state/selectors.js';
import { groupLooks, personLooks } from './cell-looks.js';
import { formatDayParts, formatLongDay, formatTime, isOtherDay } from './format.js';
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
    const hasNewHolidays = state.holidays !== previous.holidays;
    if (hasNewHolidays) markHolidays(event, state.holidays);

    // Both functions only write what changes, so painting again is cheap.
    if (person !== null) {
      if (person !== getEditedParticipant(previous) || hasNewHolidays) paintPerson(event, person);
    } else if (
      participants !== previous.participants ||
      state.view !== previous.view ||
      hasNewHolidays
    ) {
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

    // From another time zone, the days of the meeting can go past midnight.
    const isNextDay = (position) =>
      position >= 0 && isOtherDay(slotToInstant(event, position), dayStarts[0]);

    const rows = Array.from({ length: slotsPerDay }, (_, position) => {
      const startsHour = position % 2 === 0;
      const row = element('div', { role: 'row', className: 'cal-row' });
      row.classList.toggle('is-hour', startsHour);
      row.classList.toggle('is-midnight', isNextDay(position) && !isNextDay(position - 1));
      const header = rowHeader(formatTime(slotToInstant(event, position)), startsHour);
      if (startsHour && isNextDay(position) && !isNextDay(position - 2)) {
        header.append(' ', element('span', { className: 'cal-next-day', textContent: '+1 día' }));
      }
      row.append(header);
      for (let day = 0; day < dayStarts.length; day++) {
        const slot = slotAt(event, day, position);
        labels[slot] = labelOf(event, slot, null);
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

  /** The holidays arrive later than the event, if they arrive. */
  function markHolidays(event, holidays) {
    const headers = calendar.querySelectorAll('.cal-day');
    holidays.forEach((name, day) => {
      headers[day].querySelector('.cal-holiday')?.remove();
      headers[day].ariaLabel = dayLabel(event, day, name);
      if (name !== null) {
        headers[day].append(element('span', { className: 'cal-holiday', textContent: name }));
      }
      for (let position = 0; position < event.slotsPerDay; position++) {
        const slot = slotAt(event, day, position);
        labels[slot] = labelOf(event, slot, name);
        cells[slot].classList.toggle('is-holiday', name !== null);
      }
    });
  }

  function paintPerson(event, { name, slots }) {
    calendar.ariaLabel = `Disponibilidad de ${name}`;
    calendar.setAttribute('aria-describedby', 'keyboard-help');
    calendar.ariaMultiSelectable = 'true';
    calendar.ariaReadOnly = null;
    const looks = personLooks(event, slots);
    // The first cell shows the hours of the whole block, so its name says them too.
    const blockOf = ({ run, text, more }) => (run === 'start' ? `. Bloque de ${text}${more}` : '');
    paint(looks, (slot) => ({
      ariaSelected: String(slots[slot] === 1),
      ariaLabel: `${labels[slot]}${blockOf(looks[slot])}`,
    }));
  }

  function paintGroup(event, participants) {
    const counts = aggregateAvailability(event, participants);
    calendar.ariaLabel = 'Disponibilidad del grupo';
    calendar.removeAttribute('aria-describedby'); // Space does not mark anything here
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

  const days = event.dayStarts.map((instant, index) => {
    const { weekday, day, month } = formatDayParts(instant);
    const header = element('div', { role: 'columnheader', className: 'cal-day' });
    header.ariaLabel = dayLabel(event, index, null);
    header.append(
      element('span', { className: 'cal-weekday', textContent: weekday }),
      element('span', { className: 'cal-number', textContent: day }),
      element('span', { className: 'cal-month', textContent: month }),
    );
    if (hasOwnTime(event, index)) {
      const text = `desde ${formatTime(instant)}`;
      header.append(element('span', { className: 'cal-shift', textContent: text }));
    }
    return header;
  });

  row.append(corner, ...days);
  return row;
}

/** With a change of clocks in the middle, some days do not start at the time of the first row. */
function hasOwnTime({ dayStarts }, day) {
  return formatTime(dayStarts[day]) !== formatTime(dayStarts[0]);
}

function dayLabel(event, day, holiday) {
  const instant = event.dayStarts[day];
  const start = hasOwnTime(event, day) ? `empieza a las ${formatTime(instant)}` : null;
  return [formatLongDay(instant), holiday, start].filter(Boolean).join(', ');
}

function labelOf(event, slot, holiday) {
  const instant = slotToInstant(event, slot);
  const hours = `${formatTime(instant)} a ${formatTime(instant + SLOT_MS)}`;
  return [formatLongDay(instant), holiday, hours].filter(Boolean).join(', ');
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
