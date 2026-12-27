/**
 * Dates and times as people read them, in the time zone of whoever is looking.
 *
 * The formatters are created once. Building an Intl.DateTimeFormat loads the data of the language
 * and the time zone, so creating one per cell of the calendar would be hundreds of times slower.
 */

import { SLOT_MINUTES, SLOT_MS, slotToInstant } from '../core/time.js';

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

/** '1 persona', '3 personas' */
export function formatCount(count, singular, plural) {
  return `${count} ${count === 1 ? singular : plural}`;
}

/** What the group has to decide, in two sentences. */
export function describeEvent(event) {
  const { dayStarts, slotsPerDay, minSlots, minAttendees } = event;
  const firstDay = formatLongDay(dayStarts[0]);
  const lastDay = formatLongDay(dayStarts.at(-1));
  const days = dayStarts.length === 1 ? `El ${firstDay}` : `Del ${firstDay} al ${lastDay}`;
  const start = formatTime(dayStarts[0]);
  const end = formatTime(slotToInstant(event, slotsPerDay - 1) + SLOT_MS);
  const people = formatCount(minAttendees, 'persona', 'personas');
  return `${days}, de ${start} a ${end}. Buscan al menos ${formatDuration(minSlots)} con ${people} o más.`;
}
