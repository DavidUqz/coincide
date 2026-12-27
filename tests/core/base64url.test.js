import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { decodeBase64Url, encodeBase64Url } from '../../src/js/core/base64url.js';
import { mulberry32, randomInt } from '../helpers/random.js';

const bytesOf = (text) => new TextEncoder().encode(text);

/** Test vectors of RFC 4648, section 10, without padding. */
const RFC_VECTORS = [
  ['', ''],
  ['f', 'Zg'],
  ['fo', 'Zm8'],
  ['foo', 'Zm9v'],
  ['foob', 'Zm9vYg'],
  ['fooba', 'Zm9vYmE'],
  ['foobar', 'Zm9vYmFy'],
];

describe('base64url', () => {
  it('matches the test vectors of RFC 4648', () => {
    for (const [text, encoded] of RFC_VECTORS) {
      assert.equal(encodeBase64Url(bytesOf(text)), encoded);
      assert.deepEqual(decodeBase64Url(encoded), bytesOf(text));
    }
  });

  it('uses "-" and "_" instead of "+" and "/"', () => {
    assert.equal(encodeBase64Url(Uint8Array.of(0xfb, 0xff)), '-_8');
    assert.deepEqual(decodeBase64Url('-_8'), Uint8Array.of(0xfb, 0xff));
  });

  it('gives the same result as Node for random bytes', () => {
    const rng = mulberry32(64);
    for (let length = 0; length <= 300; length++) {
      const bytes = Uint8Array.from({ length }, () => randomInt(rng, 0, 255));
      const expected = Buffer.from(bytes).toString('base64url');
      assert.equal(encodeBase64Url(bytes), expected);
      assert.deepEqual(decodeBase64Url(expected), bytes);
    }
  });

  const invalid = [
    ['an impossible length', 'Zm9vY'],
    ['the other alphabet', '+/8'],
    ['padding', 'Zg=='],
    ['spaces', 'Zm 9'],
    ['a character that takes two code units', 'Zm😀'],
    ['bits left over that are not zero', 'Zh'],
  ];
  for (const [description, text] of invalid) {
    it(`rejects ${description}`, () => {
      assert.throws(() => decodeBase64Url(text), { name: 'DecodeError', code: 'invalid-base64' });
    });
  }
});
