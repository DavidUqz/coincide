import { createEvent, totalSlots } from '../../src/js/core/time.js';
import { randomInt, randomItem } from './random.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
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

const NAMES = ['Ana', 'José Ñúñez', '李小龍', 'Zoë 👩‍💻', 'O’Brien', 'مريم'];

/** A valid document of the shared link, with people sorted by id as the decoder returns them. */
export function randomDocument(rng) {
  const days = randomInt(rng, 1, 14);
  const slotsPerDay = randomInt(rng, 1, 48);
  const start = Date.UTC(
    2026,
    randomInt(rng, 0, 23),
    randomInt(rng, 1, 28),
    0,
    randomInt(rng, 0, 1439),
  );
  const dayStarts = [start];
  // Mostly 24 hours, but also the 23 and 25 of the days when the clocks change.
  while (dayStarts.length < days) dayStarts.push(dayStarts.at(-1) + randomInt(rng, 24, 25) * HOUR);

  const people = randomInt(rng, 1, 8);
  const ids = new Set();
  while (ids.size < people) ids.add(Math.floor(rng() * 2 ** 32));
  return {
    key: hex(Math.floor(rng() * 2 ** 32)),
    event: createEvent({
      title: `Junta de ${randomItem(rng, NAMES)}`,
      dayStarts,
      slotsPerDay,
      minSlots: randomInt(rng, 1, slotsPerDay),
      minAttendees: randomInt(rng, 1, 255),
    }),
    participants: [...ids]
      .sort((a, b) => a - b)
      .map((id) => ({
        id: hex(id),
        name: randomItem(rng, NAMES),
        slots: randomSlots(rng, days * slotsPerDay, randomItem(rng, PROFILES)),
        updatedAt: Math.floor(rng() * 2 ** 32),
      })),
  };
}

const hex = (number) => number.toString(16).padStart(8, '0');

const COMMON_NAMES = [
  'Ana',
  'Beto',
  'Camila',
  'Daniel Ortiz',
  'Eli',
  'Fernanda',
  'Gael',
  'Hugo Díaz',
];

/**
 * A meeting as people would make it: most days, each person is free in one or two blocks of 1 to 5
 * hours. The scripts that measure use it.
 */
export function typicalDocument(rng, { days, slotsPerDay, people }) {
  const event = createEvent({
    title: 'Revisión del proyecto final',
    dayStarts: Array.from({ length: days }, (_, day) => Date.UTC(2026, 10, 16, 14, 0) + day * DAY),
    slotsPerDay,
    minSlots: 2,
    minAttendees: 2,
  });
  const participants = Array.from({ length: people }, (_, i) => {
    const slots = new Uint8Array(totalSlots(event));
    for (let day = 0; day < days; day++) {
      for (let block = randomInt(rng, 0, 2); block > 0; block--) {
        const length = randomInt(rng, 2, 10);
        const start = day * slotsPerDay + randomInt(rng, 0, slotsPerDay - length);
        slots.fill(1, start, start + length);
      }
    }
    return {
      id: hex(Math.floor(rng() * 2 ** 32)),
      name: COMMON_NAMES[i % COMMON_NAMES.length],
      updatedAt: 1_795_000_000 + randomInt(rng, 0, 100_000),
      slots,
    };
  });
  return { key: hex(Math.floor(rng() * 2 ** 32)), event, participants };
}
