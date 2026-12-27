import { createEvent } from '../../src/js/core/time.js';
import { randomInt, randomItem } from './random.js';

const DAY = 24 * 60 * 60 * 1000;
const FIRST_DAY = Date.UTC(2026, 10, 9, 14, 0);

/**
 * How the availability of a person is distributed:
 * - uniform: every slot is free with the same probability, independently of its neighbours.
 * - blocky: alternating runs of 1 to 6 slots, closer to a real schedule.
 * - all-free: everything is free, the worst case of the brute force.
 */
export const PROFILES = ['uniform', 'blocky', 'all-free'];

export function randomSlots(rng, length, profile) {
  const slots = new Uint8Array(length);
  if (profile === 'all-free') return slots.fill(1);

  if (profile === 'uniform') {
    const probability = 0.2 + rng() * 0.7;
    return slots.map(() => (rng() < probability ? 1 : 0));
  }

  let value = randomInt(rng, 0, 1);
  for (let start = 0; start < length; value = 1 - value) {
    const end = start + randomInt(rng, 1, 6);
    slots.fill(value, start, end);
    start = end;
  }
  return slots;
}

/** An event with consecutive days that start at the same time. */
export function buildEvent({ days, slotsPerDay, minSlots, minAttendees }) {
  return createEvent({
    title: 'Generated event',
    dayStarts: Array.from({ length: days }, (_, d) => FIRST_DAY + d * DAY),
    slotsPerDay,
    minSlots,
    minAttendees,
  });
}

export function buildParticipants(rng, count, slotCount, profile) {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i}`,
    name: `Person ${i}`,
    slots: randomSlots(rng, slotCount, profile),
  }));
}

/**
 * Small on purpose. Most bugs live at the limits (day changes, meetings as long as the day,
 * nobody available), and small scenarios touch many limits each.
 */
export function randomScenario(rng) {
  const days = randomInt(rng, 1, 4);
  const slotsPerDay = randomInt(rng, 1, 12);
  const people = randomInt(rng, 0, 10);
  const event = buildEvent({
    days,
    slotsPerDay,
    minSlots: randomInt(rng, 1, slotsPerDay),
    minAttendees: randomInt(rng, 1, Math.max(1, people)),
  });
  const participants = buildParticipants(
    rng,
    people,
    days * slotsPerDay,
    randomItem(rng, PROFILES),
  );
  return { event, participants, limit: randomInt(rng, 1, 8) };
}
