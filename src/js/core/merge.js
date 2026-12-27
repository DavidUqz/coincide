import { packBits } from './bits.js';
import { MAX_PARTICIPANTS } from './participants.js';

/**
 * Combines copies of a meeting that several people have edited on their own.
 *
 * Each person is a unit: if two copies have different versions of somebody, the most recent one
 * wins (last writer wins). Usually each person only edits their own hours, so there is seldom a
 * real conflict.
 *
 * The result does not depend on the order in which the copies arrive, on how they are grouped, or
 * on a copy arriving twice. Those three properties (commutative, associative and idempotent) let
 * everybody reach the same result without a server that puts the changes in order.
 *
 * Limitation: nothing says that somebody was removed. If another copy still has them, they come
 * back. See docs/adr/0007.
 */

/** Two copies can be merged if they come from the same meeting. Its settings never change. */
export function canMerge(a, b) {
  return a.key === b.key && isSameEvent(a.event, b.event);
}

/**
 * O(P·S)
 *
 * @template {import('./encoding.js').DatedParticipant} P
 * @param {readonly P[]} ours
 * @param {readonly P[]} theirs of the same meeting
 * @returns {P[]} sorted by id
 * @throws {RangeError} if there are more than MAX_PARTICIPANTS
 */
export function mergeParticipants(ours, theirs) {
  const merged = new Map(ours.map((person) => [person.id, person]));
  for (const person of theirs) {
    const known = merged.get(person.id);
    if (known === undefined || compareVersions(person, known) > 0) merged.set(person.id, person);
  }
  if (merged.size > MAX_PARTICIPANTS) {
    throw new RangeError(`there would be ${merged.size} participants`);
  }
  return [...merged.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
}

/**
 * When a change is made now, in seconds. It is never earlier than the version it replaces: if a
 * clock is late, the change would lose against the version that the person has just edited.
 *
 * @param {number} now seconds since 1970
 * @param {number} [previous] updatedAt of the version that is being changed
 */
export function nextUpdatedAt(now, previous = 0) {
  return Math.min(Math.max(now, previous + 1), 0xffffffff); // what fits in the shared link
}

/** Same name and same hours, whenever they were written. */
export function hasSameContent(a, b) {
  return a.name === b.name && compareBytes(a.slots, b.slots) === 0;
}

/**
 * Positive if a wins. Two different versions from the same second need some winner, and any rule
 * is good as long as everybody applies the same one.
 */
function compareVersions(a, b) {
  return (
    a.updatedAt - b.updatedAt ||
    compareBytes(packBits(a.slots), packBits(b.slots)) ||
    (a.name < b.name ? -1 : Number(a.name > b.name))
  );
}

/** Like comparing words in a dictionary: the first difference decides, and then the length. */
function compareBytes(a, b) {
  const length = Math.min(a.length, b.length);
  for (let i = 0; i < length; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return a.length - b.length;
}

function isSameEvent(a, b) {
  return (
    a.title === b.title &&
    a.slotsPerDay === b.slotsPerDay &&
    a.minSlots === b.minSlots &&
    a.minAttendees === b.minAttendees &&
    a.dayStarts.length === b.dayStarts.length &&
    a.dayStarts.every((instant, day) => instant === b.dayStarts[day])
  );
}
