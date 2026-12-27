import { MAX_PARTICIPANTS } from '../core/participants.js';
import { formatDuration, formatNames } from './format.js';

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

/** Problems of a link that the person can solve. The rest of them only say that it is damaged. */
const INCOMPLETE = 'El enlace está incompleto. Pide que te lo manden otra vez y cópialo entero.';
const LINK_MESSAGES = {
  incomplete: INCOMPLETE,
  truncated: INCOMPLETE,
  'unsupported-version':
    'El enlace es de una versión más nueva de Coincide. Recarga la página y ábrelo otra vez.',
};

/** @param {string} code of a DecodeError */
export function linkMessage(code) {
  return (
    LINK_MESSAGES[code] ??
    'El enlace está dañado y no se puede leer. Pide que te lo manden otra vez.'
  );
}

/** What happened with a copy of the meeting: the result of actions.mergeMeeting. */
export function describeMerge({ status, added, updated }) {
  if (status === 'other-meeting') return 'Ese enlace es de otra reunión. Ábrelo en otra pestaña.';
  if (status === 'too-many-people') {
    return `Entre las dos copias hay más de ${MAX_PARTICIPANTS} personas, y no caben en un enlace.`;
  }
  const sentences = [];
  if (added.length > 0) {
    sentences.push(`Se ${added.length === 1 ? 'agregó' : 'agregaron'} ${formatNames(added)}.`);
  }
  if (updated.length > 0) {
    sentences.push(
      `Se ${updated.length === 1 ? 'actualizó' : 'actualizaron'} ${formatNames(updated)}.`,
    );
  }
  return sentences.length === 0 ? 'Ese enlace no trae nada nuevo.' : sentences.join(' ');
}

const FALLBACK = 'Revisa este campo.';

/** Never throws: a missing message must not stop the person from seeing that something is wrong. */
export function setupMessage(issue) {
  const write = SETUP_MESSAGES[issue.field]?.[issue.code];
  if (write) return write(issue);
  console.warn('Missing message for', issue);
  return FALLBACK;
}
