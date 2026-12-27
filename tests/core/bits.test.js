import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { packBits, unpackBits } from '../../src/js/core/bits.js';
import { slotsFromPattern } from '../helpers/patterns.js';
import { mulberry32, randomInt } from '../helpers/random.js';

describe('packBits', () => {
  it('puts the first value in the highest bit and fills the end with zeros', () => {
    assert.deepEqual(packBits(slotsFromPattern('##..#....#')), Uint8Array.of(0xc8, 0x40));
  });

  it('uses only the bytes it needs', () => {
    const sizes = [0, 1, 7, 8, 9, 672].map((length) => packBits(new Uint8Array(length)).length);
    assert.deepEqual(sizes, [0, 1, 1, 1, 2, 84]);
  });
});

describe('unpackBits', () => {
  it('is the inverse of packBits for every length', () => {
    const rng = mulberry32(13);
    for (let length = 0; length <= 672; length++) {
      const values = Uint8Array.from({ length }, () => randomInt(rng, 0, 1));
      assert.deepEqual(unpackBits(packBits(values), length), values, `length ${length}`);
    }
  });

  it('rejects any padding bit that is not zero', () => {
    for (let bit = 0; bit < 6; bit++) {
      assert.throws(() => unpackBits(Uint8Array.of(0xff, 0xc0 | (1 << bit)), 10), {
        name: 'DecodeError',
        code: 'invalid-bits',
      });
    }
    assert.deepEqual(unpackBits(Uint8Array.of(0xff, 0xc0), 10), new Uint8Array(10).fill(1));
  });
});
