/**
 * Base64 with the alphabet for URLs of RFC 4648 (section 5), without padding.
 *
 * Browsers include this as Uint8Array.prototype.toBase64(), but only since 2025, and the phone of
 * whoever receives a link can be older than that. btoa() needs an intermediate string and uses
 * "+" and "/", which mean something else in a URL.
 */

import { DecodeError } from './errors.js';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const VALUES = new Map([...ALPHABET].map((character, value) => [character, value]));

/** Every 3 bytes (24 bits) become 4 characters of 6 bits. O(n) */
export function encodeBase64Url(bytes) {
  let text = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const [a, b = 0, c = 0] = bytes.subarray(i, i + 3);
    const group = (a << 16) | (b << 8) | c;
    text +=
      ALPHABET[group >> 18] +
      ALPHABET[(group >> 12) & 63] +
      ALPHABET[(group >> 6) & 63] +
      ALPHABET[group & 63];
  }
  // The last group may have 1 or 2 bytes, which only fill 2 or 3 characters.
  const missing = (3 - (bytes.length % 3)) % 3;
  return missing === 0 ? text : text.slice(0, -missing);
}

/**
 * Strict: every sequence of bytes has exactly one valid text. O(n)
 *
 * @param {string} text
 * @returns {Uint8Array}
 * @throws {DecodeError} if there is any other character, padding included, if no sequence of
 *   bytes has that length, or if the bits that are left over are not zero
 */
export function decodeBase64Url(text) {
  if (text.length % 4 === 1) throw new DecodeError('invalid-base64', 'impossible length');

  const bytes = new Uint8Array(Math.floor((text.length * 6) / 8));
  let pending = 0; // bits that have been read and do not complete a byte yet
  let pendingCount = 0;
  let length = 0;
  for (const character of text) {
    const value = VALUES.get(character);
    if (value === undefined) {
      throw new DecodeError('invalid-base64', `unexpected ${JSON.stringify(character)}`);
    }
    pending = (pending << 6) | value;
    pendingCount += 6;
    if (pendingCount >= 8) {
      pendingCount -= 8;
      bytes[length++] = pending >> pendingCount;
      pending &= (1 << pendingCount) - 1;
    }
  }
  if (pending !== 0) throw new DecodeError('invalid-base64', 'the bits left over are not zero');
  return bytes;
}
