/**
 * Time model.
 *
 * An event covers 1 to 14 days, and every day has the same number of 30-minute slots. Slots are
 * numbered in one sequence across all days, so the rest of the app works with plain integers:
 *
 *   slot s  →  day floor(s / slotsPerDay), position s % slotsPerDay
 *
 * Each day stores its own start as a UTC instant. Adding "24 hours × day" to the first day would
 * be wrong: days last 23 or 25 hours when a time zone changes its clocks.
 */

import { cleanText } from './text.js';
import { assertIntegerInRange, checkIntegerInRange, issueToError } from './validate.js';

export const SLOT_MINUTES = 30;
export const MINUTE_MS = 60_000;
export const SLOT_MS = SLOT_MINUTES * MINUTE_MS;
export const MAX_DAYS = 14;
export const MAX_SLOTS_PER_DAY = (24 * 60) / SLOT_MINUTES;
export const MAX_TITLE_LENGTH = 80;

/** minAttendees travels in one byte of the shared link. */
export const MAX_MIN_ATTENDEES = 255;

/** 9999-12-31T23:59:00Z. In minutes it still fits in the 32 bits that the shared link gives it. */
export const MAX_INSTANT = Date.UTC(9999, 11, 31, 23, 59);

/**
 * @typedef {Object} CoordinationEvent
 * @property {string} title 1–80 characters, already clean
 * @property {readonly number[]} dayStarts UTC ms of the first slot of each day
 * @property {number} slotsPerDay 1–48
 * @property {number} minSlots minimum meeting length, in slots
 * @property {number} minAttendees minimum number of people who must be able to attend
 */

/**
 * Finds EVERY problem in a createEvent input. Never throws. O(days)
 *
 * A check is skipped when it depends on a value that is already wrong: complaining about the
 * length of the meeting when the real problem is the length of the day would only confuse.
 *
 * @param {unknown} input
 * @returns {readonly import('./validate.js').Issue[]} frozen; empty when the input is valid
 */
export function checkEventInput(input) {
  const { title, dayStarts, slotsPerDay, minSlots, minAttendees } = Object(input);

  const slotsPerDayIssue = checkIntegerInRange('slotsPerDay', slotsPerDay, 1, MAX_SLOTS_PER_DAY);
  const validSlotsPerDay = slotsPerDayIssue ? null : slotsPerDay;

  const issues = [
    checkTitle(title),
    checkDayStarts(dayStarts, validSlotsPerDay),
    slotsPerDayIssue,
    checkIntegerInRange('minSlots', minSlots, 1, validSlotsPerDay ?? MAX_SLOTS_PER_DAY),
    checkIntegerInRange('minAttendees', minAttendees, 1, MAX_MIN_ATTENDEES),
  ];

  return Object.freeze(issues.filter((issue) => issue !== null));
}

/**
 * Builds a valid, deeply frozen event. Whoever holds an event never needs to validate it again.
 *
 * @param {{ title: string, dayStarts: number[], slotsPerDay: number, minSlots: number, minAttendees: number }} input
 * @returns {Readonly<CoordinationEvent>}
 * @throws {TypeError | RangeError} for the first problem found, naming the field
 */
export function createEvent(input) {
  const [firstIssue] = checkEventInput(input);
  if (firstIssue) throw issueToError(firstIssue);

  const { title, dayStarts, slotsPerDay, minSlots, minAttendees } = input;
  return Object.freeze({
    title: cleanText(title),
    // Object.freeze is shallow and the caller keeps its own array: copy it, then freeze the copy.
    dayStarts: Object.freeze([...dayStarts]),
    slotsPerDay,
    minSlots,
    minAttendees,
  });
}

/** Total number of slots, S. O(1) */
export function totalSlots(event) {
  return event.dayStarts.length * event.slotsPerDay;
}

/** Day index of slot s. O(1) @throws {TypeError | RangeError} if s is not a slot of the event */
export function dayOf(event, s) {
  assertSlot(event, s);
  return Math.floor(s / event.slotsPerDay);
}

/** Position of slot s within its day. O(1) @throws {TypeError | RangeError} */
export function slotInDay(event, s) {
  assertSlot(event, s);
  return s % event.slotsPerDay;
}

/** Slot at a position of a day: the inverse of dayOf and slotInDay. O(1) */
export function slotAt(event, day, position) {
  assertIntegerInRange('day', day, 0, event.dayStarts.length - 1);
  assertIntegerInRange('position', position, 0, event.slotsPerDay - 1);
  return day * event.slotsPerDay + position;
}

/** UTC ms at which slot s starts. O(1) @throws {TypeError | RangeError} */
export function slotToInstant(event, s) {
  return event.dayStarts[dayOf(event, s)] + slotInDay(event, s) * SLOT_MS;
}

/**
 * When a range of slots of one day starts and ends. slotToInstant(end) would be wrong: after the
 * last slot of a day comes the first one of the next day, and after the last one, nothing. O(1)
 *
 * @returns {{ startsAt: number, endsAt: number }} UTC ms
 */
export function rangeToInstants(event, start, end) {
  const startsAt = slotToInstant(event, start);
  return { startsAt, endsAt: startsAt + (end - start) * SLOT_MS };
}

/**
 * True if the slots [start, start + length) exist and belong to a single day. The last slot of a
 * day and the first slot of the next one have consecutive numbers, but hours pass between them.
 * It answers a question, so it never throws. O(1)
 */
export function isValidWindow(event, start, length) {
  return (
    Number.isInteger(start) &&
    Number.isInteger(length) &&
    start >= 0 &&
    length >= 1 &&
    start < totalSlots(event) &&
    (start % event.slotsPerDay) + length <= event.slotsPerDay
  );
}

function assertSlot(event, s) {
  assertIntegerInRange('slot', s, 0, totalSlots(event) - 1);
}

function checkTitle(title) {
  if (typeof title !== 'string') return { field: 'title', code: 'type', expected: 'a string' };
  const { length } = cleanText(title);
  if (length < 1 || length > MAX_TITLE_LENGTH) {
    return { field: 'title', code: 'length', min: 1, max: MAX_TITLE_LENGTH };
  }
  return null;
}

/** Reports the first problem only: each check assumes that the previous ones passed. */
function checkDayStarts(dayStarts, slotsPerDay) {
  const field = 'dayStarts';
  if (!Array.isArray(dayStarts)) return { field, code: 'type', expected: 'an array' };
  if (dayStarts.length < 1 || dayStarts.length > MAX_DAYS) {
    return { field, code: 'length', min: 1, max: MAX_DAYS };
  }

  for (const [index, instant] of dayStarts.entries()) {
    if (!Number.isInteger(instant)) {
      return { field, code: 'item-type', index, expected: 'an integer' };
    }
    if (instant < 0 || instant > MAX_INSTANT) {
      return { field, code: 'item-range', index, min: 0, max: MAX_INSTANT };
    }
    if (instant % MINUTE_MS !== 0) return { field, code: 'item-precision', index };

    const gap = index === 0 ? Infinity : instant - dayStarts[index - 1];
    if (gap <= 0) return { field, code: 'order', index };
    if (slotsPerDay !== null && gap < slotsPerDay * SLOT_MS) {
      return { field, code: 'overlap', index };
    }
  }
  return null;
}
