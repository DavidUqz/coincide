/**
 * Canonical form of any text a person types: no lone surrogates, no spaces at the ends and
 * single spaces inside. Two texts that look the same are stored (and encoded) the same. O(n)
 *
 * @param {string} value
 * @returns {string}
 */
export function cleanText(value) {
  return value.toWellFormed().trim().replace(/\s+/gu, ' ');
}
