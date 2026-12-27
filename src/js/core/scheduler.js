/**
 * Finds the best times for a meeting.
 *
 * Rules:
 * 1. A window is minSlots consecutive slots of ONE day.
 * 2. A participant attends a window if all of its slots are free for them.
 * 3. A window qualifies if at least minAttendees participants attend it.
 * 4. A block is a maximal run of qualified windows with consecutive starts, in the same day and
 *    with exactly the same attendees. It spans from the first start to the end of the last window.
 *    If the same people attend the windows s and s + 1, they are free in [s, s + minSlots] too, so
 *    by induction everybody in a block is free during the whole block.
 * 5. Blocks are ranked by number of attendees, then by length, then by start. Two blocks cannot
 *    start at the same slot, so the order is always fully determined.
 */

import { assertParticipants } from './participants.js';
import { assertIntegerInRange } from './validate.js';

/**
 * @typedef {Object} Block
 * @property {number} start first slot
 * @property {number} end slot after the last one
 * @property {number} day
 * @property {readonly string[]} attendeeIds in the order the participants were given
 * @property {readonly string[]} missingIds in the order the participants were given
 */

/**
 * sums[i] = how many of the first i slots are free. With it, one subtraction answers "how many
 * free slots are there in [a, b)?": sums[b] − sums[a]. The extra 0 at the beginning makes the
 * windows that start at slot 0 work like any other. O(S)
 *
 * The largest possible sum is 672 (14 days × 48 slots). A Uint8Array would wrap around at 256
 * without any error, and only in events with many free slots.
 */
export function prefixSums(slots) {
  const sums = new Uint16Array(slots.length + 1);
  for (let i = 0; i < slots.length; i++) sums[i + 1] = sums[i] + slots[i];
  return sums;
}

/**
 * Time O(P·S + B log B) and space O(P·S), for P participants, S slots and B ≤ S blocks.
 * The cost does not depend on the length of the meeting.
 *
 * @param {import('./time.js').CoordinationEvent} event
 * @param {import('./participants.js').Participant[]} participants
 * @param {{ limit?: number }} [options]
 * @returns {readonly Block[]} the best blocks, best first
 * @throws {TypeError | RangeError} if the participants do not match the event
 */
export function findBestBlocks(event, participants, { limit = 5 } = {}) {
  assertParticipants(event, participants);
  assertIntegerInRange('limit', limit, 1, Number.MAX_SAFE_INTEGER);

  const { dayStarts, slotsPerDay, minSlots, minAttendees } = event;
  const sumsByParticipant = participants.map(({ slots }) => prefixSums(slots));
  const runs = [];

  for (let day = 0; day < dayStarts.length; day++) {
    const firstStart = day * slotsPerDay;
    const lastStart = firstStart + slotsPerDay - minSlots;
    let run = null; // starting each day without an open run keeps blocks inside one day

    for (let start = firstStart; start <= lastStart; start++) {
      const attendees = findAttendees(sumsByParticipant, start, minSlots);
      if (attendees.length < minAttendees) {
        run = null;
      } else if (run !== null && sameMembers(run.attendees, attendees)) {
        run.end = start + minSlots;
      } else {
        run = { start, end: start + minSlots, day, attendees };
        runs.push(run);
      }
    }
  }

  return runs
    .sort(byRank)
    .slice(0, limit)
    .map((run) => toBlock(run, participants));
}

/** Indices of the participants who are free in the whole window. O(P) */
function findAttendees(sumsByParticipant, start, length) {
  const attendees = [];
  for (let i = 0; i < sumsByParticipant.length; i++) {
    const sums = sumsByParticipant[i];
    if (sums[start + length] - sums[start] === length) attendees.push(i);
  }
  return attendees;
}

/** Both lists are in ascending order, so comparing them position by position is enough. O(P) */
function sameMembers(a, b) {
  return a.length === b.length && a.every((member, i) => member === b[i]);
}

function byRank(a, b) {
  return (
    b.attendees.length - a.attendees.length ||
    b.end - b.start - (a.end - a.start) ||
    a.start - b.start
  );
}

function toBlock({ start, end, day, attendees }, participants) {
  const attending = new Set(attendees);
  const idsWhere = (condition) =>
    Object.freeze(participants.filter((_, i) => condition(i)).map(({ id }) => id));

  return Object.freeze({
    start,
    end,
    day,
    attendeeIds: idsWhere((i) => attending.has(i)),
    missingIds: idsWhere((i) => !attending.has(i)),
  });
}
