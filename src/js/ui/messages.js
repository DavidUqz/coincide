import { formatDuration } from './format.js';

/**
 * Spanish copy for every problem the setup form can have: field → code → message.
 * Each message says what to do, not only what is wrong.
 */
export const SETUP_MESSAGES = {
  ownerName: {
    length: ({ max }) => `Escribe tu nombre, de hasta ${max} caracteres.`,
  },
  title: {
    length: ({ max }) => `Escribe un título, de hasta ${max} caracteres.`,
  },
  startDate: {
    invalid: () => 'Elige el primer día en el calendario.',
    'item-range': () => 'Elige un día entre los años 1970 y 9999.',
  },
  days: {
    type: () => 'Elige cuántos días en la lista.',
    range: ({ min, max }) => `Elige entre ${min} y ${max} días.`,
  },
  startHour: {
    type: () => 'Elige la hora de inicio en la lista.',
    range: () => 'Elige la hora de inicio en la lista.',
  },
  endHour: {
    type: () => 'Elige la hora de fin en la lista.',
    range: () => 'Elige la hora de fin en la lista.',
    order: () => 'La hora de fin debe ser posterior a la de inicio.',
    overlap: () =>
      'Uno de esos días dura 23 horas por el cambio de horario. Termina a las 23:00 o antes.',
  },
  minDuration: {
    invalid: () => 'Elige la duración en la lista.',
    range: ({ max }) =>
      `La reunión no cabe en un día de ${formatDuration(max)}. Elige una más corta o amplía el horario.`,
  },
  minAttendees: {
    type: () => 'Escribe un número entero, por ejemplo 3.',
    range: ({ min, max }) => `Escribe un número entre ${min} y ${max}.`,
  },
};

const FALLBACK = 'Revisa este campo.';

/** Never throws: a missing message must not stop the person from seeing that something is wrong. */
export function setupMessage(issue) {
  const write = SETUP_MESSAGES[issue.field]?.[issue.code];
  if (write) return write(issue);
  console.warn('Missing message for', issue);
  return FALLBACK;
}
