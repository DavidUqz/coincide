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
  const share = `${count}\u00a0de\u00a0${total}`; // it never ends in two lines

  if (count === 0) return 'No puede nadie.';
  if (count === total) {
    const who = total === 1 ? `Puede ${participants[0].name}` : 'Pueden todos';
    return `${who}, ${share}.`;
  }
  const can = `${count === 1 ? 'Puede' : 'Pueden'} ${share}`;
  return `${can}. ${missing.length === 1 ? 'Falta' : 'Faltan'} ${formatNames(missing)}.`;
}

/**
 * Why there are no results and what to do about it.
 *
 * @param {object} event
 * @param {object[]} participants
 * @param {{ counts: ArrayLike<number>, countsWithHolidays: ArrayLike<number> }} availability how
 *   many people can in each slot, without and with the holidays that are not proposed
 */
export function explainNoResults({ minSlots, minAttendees }, participants, availability) {
  const most = Math.max(...availability.counts);
  const wanted = formatCount(minAttendees, 'persona', 'personas');

  if (most === 0) {
    return Math.max(...availability.countsWithHolidays) === 0
      ? 'Aquí aparecerán las horas en que coinciden, en cuanto las marquen.'
      : 'Todas las horas marcadas son de días festivos, y no se proponen.';
  }
  if (participants.length < minAttendees) {
    const now = `Buscan al menos ${wanted} y por ahora hay ${participants.length}.`;
    return `${now} Agrega a quienes faltan o mándales el enlace.`;
  }
  const advice = 'Prueben marcar más horas.';
  const duration = formatDuration(minSlots);
  if (most < minAttendees) {
    const progress = most === 1 ? 'nadie coincide' : `lo más que coinciden son ${most}`;
    return `Buscan al menos ${wanted}, y por ahora ${progress}. ${advice}`;
  }
  // Enough people in some slot, but never the same ones for the whole meeting.
  if (minAttendees === 1) return `Nadie puede durante ${duration} sin interrupción. ${advice}`;
  return `Hay ratos en que coinciden ${wanted}, pero no las mismas durante ${duration}. ${advice}`;
}
