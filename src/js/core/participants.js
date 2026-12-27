import { assertAvailability } from './availability.js';

/** What fits in a link that messaging apps accept. See docs/adr/0008. */
export const MAX_PARTICIPANTS = 30;

/**
 * @typedef {Object} Participant
 * @property {string} id
 * @property {string} name
 * @property {Uint8Array} slots
 */

/**
 * Checks that every participant can be used with the event. The Set finds repeated ids in O(P);
 * comparing every pair would take O(P²). Total: O(P·S)
 *
 * @throws {TypeError} if participants is not an array or an id is not a non-empty string
 * @throws {RangeError} if two participants share an id
 * @throws whatever assertAvailability throws for their slots
 */
export function assertParticipants(event, participants) {
  if (!Array.isArray(participants)) throw new TypeError('participants must be an array');

  const ids = new Set();
  for (const { id, slots } of participants) {
    if (typeof id !== 'string' || id === '') {
      throw new TypeError('participant ids must be non-empty strings');
    }
    if (ids.has(id)) throw new RangeError(`participant id "${id}" is repeated`);
    ids.add(id);
    assertAvailability(event, slots);
  }
}
