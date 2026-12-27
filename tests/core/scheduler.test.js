import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { prefixSums } from '../../src/js/core/scheduler.js';
import { slotsFromPattern } from '../helpers/patterns.js';

describe('prefixSums', () => {
  it('counts the free slots before each position', () => {
    const sums = prefixSums(slotsFromPattern('.####.##'));
    assert.deepEqual(sums, Uint16Array.of(0, 0, 1, 2, 3, 4, 4, 5, 6));
  });

  it('has one more element than the slots, even when there are none', () => {
    assert.deepEqual(prefixSums(new Uint8Array(0)), Uint16Array.of(0));
  });

  it('does not overflow in the largest event (14 days × 48 slots, all free)', () => {
    assert.equal(prefixSums(new Uint8Array(672).fill(1)).at(-1), 672);
  });
});
