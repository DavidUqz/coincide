/**
 * Availability of one person: one byte per slot, 1 = free, 0 = busy or not marked.
 *
 * Why Uint8Array and not one bit per slot: 20 people × 672 slots are 13 KB, so saving 8× is not
 * worth bit arithmetic in every line of the algorithm. Space only matters inside the link, and
 * the packing happens there.
 *
 * Typed arrays cannot be frozen, so immutability is a convention here: no function modifies the
 * array it receives, they all return a copy. Undo/redo depends on it.
 */

import { totalSlots } from './time.js';
import { assertIntegerInRange } from './validate.js';

/** New availability with every slot busy. O(S) */
export function createAvailability(event) {
  return new Uint8Array(totalSlots(event));
}

/**
 * O(S)
 * @throws {TypeError} if slots is not a Uint8Array
 * @throws {RangeError} if it does not have one value per slot, or a value is not 0 or 1
 */
export function assertAvailability(event, slots) {
  if (!(slots instanceof Uint8Array)) throw new TypeError('slots must be a Uint8Array');
  if (slots.length !== totalSlots(event)) {
    throw new RangeError(`slots must have ${totalSlots(event)} values, not ${slots.length}`);
  }
  // A Uint8Array stores 2 or 255 without complaining, and those values would corrupt the sums.
  // Plain loop on purpose: with findIndex() this check took half of the time of a search.
  for (let i = 0; i < slots.length; i++) {
    if (slots[i] > 1) throw new RangeError(`slots[${i}] must be 0 or 1`);
  }
}

/**
 * Copy of slots with the HALF-OPEN range [start, end) set to value. O(S)
 *
 * This is the convention for time: the length is end − start, contiguous ranges share a boundary
 * without overlapping, and an empty range can be expressed.
 *
 * @throws {TypeError | RangeError}
 */
export function setRange(event, slots, start, end, value) {
  assertIntegerInRange('start', start, 0, totalSlots(event));
  assertIntegerInRange('end', end, start, totalSlots(event));
  assertIntegerInRange('value', value, 0, 1);
  return slots.slice().fill(value, start, end);
}

/**
 * Copy of slots with a rectangle of the calendar set to value. O(S)
 *
 * The corners are cells and BOTH are included, in any order. This is the convention for gestures:
 * "I dragged from this cell to that one", maybe upwards or to the left.
 *
 * @param {{ fromDay: number, toDay: number, fromSlot: number, toSlot: number }} rect
 * @throws {TypeError | RangeError}
 */
export function setRect(event, slots, { fromDay, toDay, fromSlot, toSlot }, value) {
  const { slotsPerDay, dayStarts } = event;
  assertIntegerInRange('fromDay', fromDay, 0, dayStarts.length - 1);
  assertIntegerInRange('toDay', toDay, 0, dayStarts.length - 1);
  assertIntegerInRange('fromSlot', fromSlot, 0, slotsPerDay - 1);
  assertIntegerInRange('toSlot', toSlot, 0, slotsPerDay - 1);
  assertIntegerInRange('value', value, 0, 1);

  const top = Math.min(fromSlot, toSlot);
  const bottom = Math.max(fromSlot, toSlot);
  const copy = slots.slice();
  for (let day = Math.min(fromDay, toDay); day <= Math.max(fromDay, toDay); day++) {
    const dayOffset = day * slotsPerDay;
    copy.fill(value, dayOffset + top, dayOffset + bottom + 1);
  }
  return copy;
}

/** How many people are free in each slot. O(P·S) */
export function aggregateAvailability(event, participants) {
  const counts = new Uint16Array(totalSlots(event));
  for (const { slots } of participants) {
    for (let s = 0; s < counts.length; s++) counts[s] += slots[s];
  }
  return counts;
}

/** Number of free slots. O(S) */
export function countAvailable(slots) {
  let count = 0;
  for (const value of slots) count += value;
  return count;
}
