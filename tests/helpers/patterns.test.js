import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { patternFromSlots, slotsFromPattern } from './patterns.js';

describe('availability patterns', () => {
  it('turn drawings into slots, ignoring separators', () => {
    assert.deepEqual(slotsFromPattern('..## | ##..'), Uint8Array.of(0, 0, 1, 1, 1, 1, 0, 0));
  });

  it('survive a round trip', () => {
    assert.equal(patternFromSlots(slotsFromPattern('.#.#|####|....'), 4), '.#.#|####|....');
  });

  it('point at the character that is wrong', () => {
    assert.throws(() => slotsFromPattern('..x#'), /"x" at position 2/);
  });
});
