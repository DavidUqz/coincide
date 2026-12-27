/** Questions about the state, so that no module has to know how it is organized. */

export function getActiveParticipant({ participants, activeId }) {
  return participants.find(({ id }) => id === activeId) ?? null;
}
