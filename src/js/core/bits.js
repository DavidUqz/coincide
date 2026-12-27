import { DecodeError } from './errors.js';

/**
 * Packs one 0/1 value per byte into one bit per value, the first one in the highest bit:
 *
 *   ##..#....#  →  11001000 01000000  →  C8 40
 *                            ^^^^^^ padding, always zeros
 *
 * O(S)
 *
 * @param {Uint8Array} values only zeros and ones
 */
export function packBits(values) {
  const bytes = new Uint8Array(Math.ceil(values.length / 8));
  for (let i = 0; i < values.length; i++) bytes[i >> 3] |= values[i] << (7 - (i & 7));
  return bytes;
}

/**
 * Inverse of packBits. O(S)
 *
 * @param {Uint8Array} bytes exactly the ones that `length` values need
 * @param {number} length
 * @throws {DecodeError} if the padding is not zero. Ignoring it would give several different
 *   byte sequences to the same availability.
 */
export function unpackBits(bytes, length) {
  const padding = bytes.length * 8 - length;
  if (padding > 0 && (bytes.at(-1) & ((1 << padding) - 1)) !== 0) {
    throw new DecodeError('invalid-bits', 'the padding is not zero');
  }
  const values = new Uint8Array(length);
  for (let i = 0; i < length; i++) values[i] = (bytes[i >> 3] >> (7 - (i & 7))) & 1;
  return values;
}
