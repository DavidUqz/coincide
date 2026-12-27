/**
 * Canonical form of any text a person types, so that two texts that look the same are stored (and
 * encoded) the same. O(n)
 *
 * - No characters that cannot be seen and do not belong to a name: zero-width spaces, and the
 *   marks that change the direction of the text around them, which could disguise a sentence.
 * - Line breaks, tabs and control characters become spaces. Single spaces inside, none at the ends.
 * - No lone surrogates, and each letter together with its accent (NFC).
 *
 * @param {string} value
 * @returns {string}
 */
export function cleanText(value) {
  return value
    .toWellFormed()
    .replace(/[\p{Bidi_Control}\u200B\u2060]/gu, '')
    .replace(/[\s\p{Cc}]+/gu, ' ')
    .trim()
    .normalize('NFC');
}
