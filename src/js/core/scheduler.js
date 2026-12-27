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

  const sumsByParticipant = participants.map(({ slots }) => prefixSums(slots));
  return findRuns(event, countAttendance(event, sumsByParticipant))
    .sort(byRank)
    .slice(0, limit)
    .map((run) => toBlock(run, participants, sumsByParticipant, event.minSlots));
}

function isFree(sums, start, length) {
  return sums[start + length] - sums[start] === length;
}

/**
 * For the window that starts at each slot: how many people attend it, and whether the attendees
 * are different from those of the previous window. Two consecutive windows have the same attendees
 * exactly when nobody joins or leaves between them, so there is no need to build and compare lists
 * of people. O(P·S)
 */
function countAttendance({ dayStarts, slotsPerDay, minSlots }, sumsByParticipant) {
  const slotCount = dayStarts.length * slotsPerDay;
  const counts = new Uint32Array(slotCount);
  const changes = new Uint8Array(slotCount);

  for (const sums of sumsByParticipant) {
    for (let firstStart = 0; firstStart < slotCount; firstStart += slotsPerDay) {
      const lastStart = firstStart + slotsPerDay - minSlots;
      let previous = 0;
      for (let start = firstStart; start <= lastStart; start++) {
        const attends = isFree(sums, start, minSlots) ? 1 : 0;
        counts[start] += attends;
        changes[start] |= attends ^ previous;
        previous = attends;
      }
    }
  }
  return { counts, changes };
}

/** Groups the qualified windows into blocks. O(S) */
function findRuns({ dayStarts, slotsPerDay, minSlots, minAttendees }, { counts, changes }) {
  const runs = [];
  for (let day = 0; day < dayStarts.length; day++) {
    const firstStart = day * slotsPerDay;
    const lastStart = firstStart + slotsPerDay - minSlots;
    let run = null; // starting each day without an open run keeps blocks inside one day

    for (let start = firstStart; start <= lastStart; start++) {
      if (counts[start] < minAttendees) {
        run = null;
      } else if (run !== null && !changes[start]) {
        run.end = start + minSlots;
      } else {
        run = { start, end: start + minSlots, day, attendees: counts[start] };
        runs.push(run);
      }
    }
  }
  return runs;
}

function byRank(a, b) {
  return b.attendees - a.attendees || b.end - b.start - (a.end - a.start) || a.start - b.start;
}

/** Names are only collected for the blocks that will be returned. O(P) */
function toBlock({ start, end, day }, participants, sumsByParticipant, minSlots) {
  const attendeeIds = [];
  const missingIds = [];
  participants.forEach(({ id }, i) => {
    (isFree(sumsByParticipant[i], start, minSlots) ? attendeeIds : missingIds).push(id);
  });
  return Object.freeze({
    start,
    end,
    day,
    attendeeIds: Object.freeze(attendeeIds),
    missingIds: Object.freeze(missingIds),
  });
}
