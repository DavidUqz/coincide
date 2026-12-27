/**
 * Turns the strings of the setup form into the input of createEvent. It does not touch the DOM,
 * but it lives in ui/ and not in core/ because `new Date(year, month, …)` depends on the time zone
 * of the device, which is a hidden input.
 */

import { cleanText } from '../core/text.js';
import { MAX_DAYS, SLOT_MINUTES, checkEventInput } from '../core/time.js';
import { checkIntegerInRange } from '../core/validate.js';

export const MAX_NAME_LENGTH = 40;
export const DURATIONS = [30, 60, 90, 120, 180]; // minutes

/** Order of the fields on the screen. The error summary follows it. */
export const FIELD_ORDER = [
  'ownerName',
  'title',
  'startDate',
  'days',
  'startHour',
  'endHour',
  'minDuration',
  'minAttendees',
];

/** Where the person can fix each problem found by the core. */
const FIELD_BY_CORE_FIELD = {
  title: 'title',
  dayStarts: 'startDate',
  slotsPerDay: 'endHour',
  minSlots: 'minDuration',
  minAttendees: 'minAttendees',
};

/**
 * UTC instant at which each day starts. The device's own calendar does the hard part: changes of
 * month and days of 23 or 25 hours.
 */
export function buildDayStarts({ year, month, day }, days, startHour) {
  return Array.from({ length: days }, (_, i) =>
    new Date(year, month - 1, day + i, startHour).getTime(),
  );
}

/**
 * Collects EVERY problem, at most one per field, in the order of the screen.
 *
 * @param {Record<string, string>} raw what Object.fromEntries(new FormData(form)) returns
 * @returns {{ ok: boolean, input: object, ownerName: string, issues: import('../core/validate.js').Issue[] }}
 */
export function validateSetup(raw) {
  const ownerName = cleanText(raw.ownerName ?? '');
  const date = parseDate(raw.startDate);
  const days = parseInteger(raw.days);
  const startHour = parseInteger(raw.startHour);
  const endHour = parseInteger(raw.endHour);
  const minDuration = parseInteger(raw.minDuration);

  // The <select> elements only offer valid values, but anybody can edit the page.
  const daysIssue = checkIntegerInRange('days', days, 1, MAX_DAYS);
  const startHourIssue = checkIntegerInRange('startHour', startHour, 0, 23);
  const endHourIssue =
    checkIntegerInRange('endHour', endHour, 1, 24) ??
    (endHour <= startHour ? { field: 'endHour', code: 'order' } : null);
  const formIssues = [
    ownerName.length < 1 || ownerName.length > MAX_NAME_LENGTH
      ? { field: 'ownerName', code: 'length', min: 1, max: MAX_NAME_LENGTH }
      : null,
    date === null ? { field: 'startDate', code: 'invalid' } : null,
    daysIssue,
    startHourIssue,
    endHourIssue,
    DURATIONS.includes(minDuration) ? null : { field: 'minDuration', code: 'invalid' },
  ];

  const canBuildDays = date !== null && !daysIssue && !startHourIssue;
  const input = {
    title: raw.title ?? '',
    dayStarts: canBuildDays ? buildDayStarts(date, days, startHour) : [],
    slotsPerDay: ((endHour - startHour) * 60) / SLOT_MINUTES,
    minSlots: minDuration / SLOT_MINUTES,
    minAttendees: parseInteger(raw.minAttendees),
  };

  // A value built from a wrong field is wrong too. The person only needs to hear about the cause.
  const isConsequence = {
    dayStarts: !canBuildDays,
    slotsPerDay: startHourIssue !== null || endHourIssue !== null,
  };
  const coreIssues = checkEventInput(input).filter(({ field }) => !isConsequence[field]);

  const issues = firstOfEachField([
    ...formIssues.filter((issue) => issue !== null),
    ...coreIssues.map(toFormIssue),
  ]);
  return { ok: issues.length === 0, input, ownerName, issues };
}

function toFormIssue(issue) {
  // Days overlap when one of them lasts 23 hours. The end time is what can solve it.
  const field = issue.code === 'overlap' ? 'endHour' : FIELD_BY_CORE_FIELD[issue.field];
  return { ...issue, field };
}

/** The form's own problems come first in the list because they are more specific. */
function firstOfEachField(issues) {
  return FIELD_ORDER.map((field) => issues.find((issue) => issue.field === field)).filter(
    (issue) => issue !== undefined,
  );
}

function parseInteger(text) {
  return /^\d+$/.test(text?.trim()) ? Number(text) : NaN;
}

/**
 * Two traps avoided here:
 * - new Date('2026-11-16') is midnight in UTC, which in Mexico is still the 15th.
 * - new Date(2026, 1, 30) does not fail: it "corrects" February 30 to March 2.
 */
function parseDate(text) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text ?? '');
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(year, month - 1, day);
  const exists =
    date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  return exists ? { year, month, day } : null;
}
