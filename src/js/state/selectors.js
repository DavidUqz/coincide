/** Questions about the state, so that no module has to know how it is organized. */

/** The person whose availability can be edited now. In the view of the group there is nobody. */
export function getEditedParticipant({ view, participants, activeId }) {
  if (view !== 'person') return null;
  return participants.find(({ id }) => id === activeId) ?? null;
}

/**
 * What is shared, without anything that only concerns this screen.
 *
 * @returns {import('../core/encoding.js').MeetingDocument}
 */
export function getDocument({ key, event, participants }) {
  return { key, event, participants };
}
