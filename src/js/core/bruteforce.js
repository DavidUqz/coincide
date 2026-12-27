import { assertParticipants } from './participants.js';
import { dayOf, isValidWindow, totalSlots } from './time.js';
import { assertIntegerInRange } from './validate.js';

/**
 * Reference implementation of findBestBlocks (the rules are documented in scheduler.js).
 *
 * It is slow and obvious on purpose: the tests use it as an oracle and the benchmarks as a
 * baseline. Apart from input validation it shares no code with scheduler.js, because an oracle
 * that shares code with what it checks also shares its bugs. The app never loads this file.
 *
 * O(P·S·D) in the worst case, where D is the length of the meeting in slots.
 */
export function findBestBlocksBruteForce(event, participants, { limit = 5 } = {}) {
  assertParticipants(event, participants);
  assertIntegerInRange('limit', limit, 1, Number.MAX_SAFE_INTEGER);

  const windows = [];
  for (let start = 0; start < totalSlots(event); start++) {
    if (!isValidWindow(event, start, event.minSlots)) continue;
    const attendees = participants.filter((p) => isFree(p.slots, start, event.minSlots));
    if (attendees.length < event.minAttendees) continue;
    windows.push({ start, day: dayOf(event, start), ids: attendees.map((p) => p.id) });
  }

  const runs = [];
  for (const { start, day, ids } of windows) {
    const run = runs.at(-1);
    if (run && run.day === day && run.lastStart === start - 1 && sameIds(run.ids, ids)) {
      run.lastStart = start;
    } else {
      runs.push({ start, lastStart: start, day, ids });
    }
  }

  return runs
    .map(({ start, lastStart, day, ids }) =>
      Object.freeze({
        start,
        end: lastStart + event.minSlots,
        day,
        attendeeIds: Object.freeze(ids),
        missingIds: Object.freeze(participants.map((p) => p.id).filter((id) => !ids.includes(id))),
      }),
    )
    .sort((a, b) => {
      if (a.attendeeIds.length !== b.attendeeIds.length) {
        return b.attendeeIds.length - a.attendeeIds.length;
      }
      if (a.end - a.start !== b.end - b.start) return b.end - b.start - (a.end - a.start);
      return a.start - b.start;
    })
    .slice(0, limit);
}

/** Stops at the first busy slot, as anyone would write it. Without this the baseline would cheat. */
function isFree(slots, start, length) {
  for (let s = start; s < start + length; s++) {
    if (slots[s] === 0) return false;
  }
  return true;
}

function sameIds(a, b) {
  return a.length === b.length && a.every((id, i) => id === b[i]);
}
