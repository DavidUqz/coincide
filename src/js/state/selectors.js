/** Questions about the state, so that no module has to know how it is organized. */

import { setRange } from '../core/availability.js';

/** The person whose availability can be edited now. In the view of the group there is nobody. */
export function getEditedParticipant({ view, participants, activeId }) {
  if (view !== 'person') return null;
  return participants.find(({ id }) => id === activeId) ?? null;
}

/** The people as the search for the best hours sees them: nobody can on the holidays to skip. */
export function getPeopleForSearch({ event, participants, holidays, skipHolidays }) {
  const skipped = skipHolidays ? holidays.flatMap((name, day) => (name === null ? [] : [day])) : [];
  if (skipped.length === 0) return participants;
  const clear = (slots, day) =>
    setRange(event, slots, day * event.slotsPerDay, (day + 1) * event.slotsPerDay, 0);
  return participants.map((person) => ({ ...person, slots: skipped.reduce(clear, person.slots) }));
}

/**
 * What is shared, without anything that only concerns this screen.
 *
 * @returns {import('../core/encoding.js').MeetingDocument}
 */
export function getDocument({ key, event, participants }) {
  return { key, event, participants };
}
