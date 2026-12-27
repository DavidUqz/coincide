import { cleanText } from './text.js';

export const MAX_NAME_LENGTH = 40;

/**
 * @param {string} name after cleanText
 * @returns {import('./validate.js').Issue | null} null if the name can be used
 */
export function checkName(name) {
  if (name.length >= 1 && name.length <= MAX_NAME_LENGTH) return null;
  return { field: 'name', code: 'length', min: 1, max: MAX_NAME_LENGTH };
}

/**
 * Form used only to compare names: "José", "jose" and " JOSÉ " are the same name for people.
 * NFD separates each letter from its accent, and \p{M} matches the accents.
 */
export function normalizeName(name) {
  return cleanText(name).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

const collator = new Intl.Collator('es-MX', { numeric: true });

/**
 * Alphabetical order, with ñ after n and accents ignored unless they are the only difference.
 * Everybody sees the people in the same order, whoever added them first.
 */
export function comparePeople(a, b) {
  return collator.compare(a.name, b.name) || (a.id < b.id ? -1 : 1);
}

/**
 * Somebody else who is called the same. Two different people can share a name, so this is
 * something to warn about, not an error. O(P)
 *
 * @param {import('./participants.js').Participant[]} participants
 * @param {string} name
 * @param {string | null} [exceptId] the person who is changing their own name
 */
export function findNamesake(participants, name, exceptId = null) {
  const wanted = normalizeName(name);
  return participants.find((p) => p.id !== exceptId && normalizeName(p.name) === wanted) ?? null;
}
