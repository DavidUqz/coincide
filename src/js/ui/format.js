/**
 * Dates and times as people read them, in the time zone of whoever is looking.
 *
 * The formatters are created once. Building an Intl.DateTimeFormat loads the data of the language
 * and the time zone, so creating one per cell of the calendar would be hundreds of times slower.
 */

import { SLOT_MINUTES, rangeToInstants } from '../core/time.js';

const LOCALE = 'es-MX';
const time = new Intl.DateTimeFormat(LOCALE, {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const longDay = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' });
const shortDay = new Intl.DateTimeFormat(LOCALE, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});
const number = new Intl.NumberFormat(LOCALE);
const list = new Intl.ListFormat(LOCALE);

/**
 * 'YYYY-MM-DD' in local time. toISOString() would give the date in UTC: from 18:00 on, tomorrow
 * for most of Mexico.
 */
export function formatIsoDate(instant) {
  const date = new Date(instant);
  const twoDigits = (value) => String(value).padStart(2, '0');
  const year = String(date.getFullYear()).padStart(4, '0');
  return [year, twoDigits(date.getMonth() + 1), twoDigits(date.getDate())].join('-');
}

/** Whether it is not the same day, for whoever is looking. */
export const isOtherDay = (a, b) => formatIsoDate(a) !== formatIsoDate(b);

/** '09:00' */
export const formatTime = (instant) => time.format(instant);

/** 'lunes 16 de noviembre' (Intl adds a comma that reads badly in the middle of a sentence) */
export const formatLongDay = (instant) => longDay.format(instant).replace(',', '');

/** { weekday: 'lun', day: '16', month: 'nov' } */
export function formatDayParts(instant) {
  const parts = shortDay.formatToParts(instant);
  const valueOf = (type) => parts.find((part) => part.type === type).value;
  return { weekday: valueOf('weekday'), day: valueOf('day'), month: valueOf('month') };
}

/** 1 → '30 min', 2 → '1 h', 3 → '1 h 30 min'. The number and its unit never end in different lines. */
export function formatDuration(slots) {
  const minutes = slots * SLOT_MINUTES;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const parts = [];
  if (hours > 0 || rest === 0) parts.push(`${hours}\u00a0h`);
  if (rest > 0) parts.push(`${rest}\u00a0min`);
  return parts.join(' ');
}

/** 0 → '0 h', 3 → '1.5 h'. Shorter than formatDuration, for places with little room. */
export const formatHours = (slots) => `${number.format((slots * SLOT_MINUTES) / 60)}\u00a0h`;

/** '10:30 a 12:00' */
export function formatSlotRange(event, start, end) {
  const { startsAt, endsAt } = rangeToInstants(event, start, end);
  return `${formatTime(startsAt)} a ${formatTime(endsAt)}`;
}

/** 'Ana', 'Ana y Beto', 'Ana, Beto y Cami', 'Ana, Beto y 3 más' */
export function formatNames(names, max = 3) {
  if (names.length <= max) return list.format(names);
  const shown = names.slice(0, max - 1);
  return list.format([...shown, `${names.length - shown.length} más`]);
}

/** '1 persona', '3 personas' */
export function formatCount(count, singular, plural) {
  return `${count} ${count === 1 ? singular : plural}`;
}

/** What the group has to decide, in two sentences. */
export function describeEvent(event) {
  const { dayStarts, slotsPerDay, minSlots, minAttendees } = event;
  const { startsAt, endsAt } = rangeToInstants(event, 0, slotsPerDay);
  const hours = formatSlotRange(event, 0, slotsPerDay);
  // From another time zone, the days of the meeting can go past midnight.
  const nextDay = isOtherDay(startsAt, endsAt - 1) ? ' del día siguiente' : '';
  const people = formatCount(minAttendees, 'persona', 'personas');
  const goal = `Buscan al menos ${formatDuration(minSlots)} con ${people} o más.`;
  return `${describeDays(dayStarts)}, de ${hours}${nextDay}. ${goal}`;
}

/** Without repeating the month: 'Del lunes 16 al domingo 22 de noviembre'. */
function describeDays(dayStarts) {
  const [first, last] = [dayStarts[0], dayStarts.at(-1)];
  if (first === last) return `El ${formatLongDay(first)}`;
  const month = / de \S+$/;
  const [start, end] = [formatLongDay(first), formatLongDay(last)];
  const isSameMonth = month.exec(start)[0] === month.exec(end)[0];
  return `Del ${isSameMonth ? start.replace(month, '') : start} al ${end}`;
}
