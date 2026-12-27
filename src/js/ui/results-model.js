import { formatCount, formatDuration, formatNames } from './format.js';

/**
 * 'Pueden todos, 5 de 5.', 'Pueden 4 de 5. Falta Cami.', 'No puede nadie.'
 *
 * @param {object[]} participants
 * @param {(participant: object) => boolean} canAttend
 */
export function describeAttendance(participants, canAttend) {
  const total = participants.length;
  const missing = participants.filter((person) => !canAttend(person)).map(({ name }) => name);
  const count = total - missing.length;

  if (count === 0) return 'No puede nadie.';
  if (count === total) {
    const who = total === 1 ? `Puede ${participants[0].name}` : 'Pueden todos';
    return `${who}, ${count} de ${total}.`;
  }
  const can = `${count === 1 ? 'Puede' : 'Pueden'} ${count} de ${total}`;
  return `${can}. ${missing.length === 1 ? 'Falta' : 'Faltan'} ${formatNames(missing)}.`;
}

/**
 * Why there are no results and what to do about it.
 *
 * @param {object} event
 * @param {object[]} participants
 * @param {ArrayLike<number>} counts how many people can in each slot
 */
export function explainNoResults({ minSlots, minAttendees }, participants, counts) {
  const most = Math.max(...counts);
  const wanted = formatCount(minAttendees, 'persona', 'personas');

  if (most === 0) return 'Aquí aparecerán las horas en que coinciden, en cuanto las marquen.';
  if (participants.length < minAttendees) {
    return `Buscan al menos ${wanted} y por ahora hay ${participants.length}. Agrega a quienes faltan.`;
  }
  const advice = 'Prueben marcar más horas.';
  const duration = formatDuration(minSlots);
  if (most < minAttendees) {
    return `Buscan al menos ${wanted}, y lo más que coinciden al mismo tiempo son ${most}. ${advice}`;
  }
  // Enough people in some slot, but never the same ones for the whole meeting.
  if (minAttendees === 1) return `Nadie puede durante ${duration} sin interrupción. ${advice}`;
  return `Hay ratos en que coinciden ${wanted}, pero no las mismas durante ${duration}. ${advice}`;
}
