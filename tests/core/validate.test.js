import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  assertIntegerInRange,
  checkIntegerInRange,
  issueToError,
} from '../../src/js/core/validate.js';

describe('checkIntegerInRange', () => {
  it('accepts both ends of the range', () => {
    assert.equal(checkIntegerInRange('n', 1, 1, 5), null);
    assert.equal(checkIntegerInRange('n', 5, 1, 5), null);
  });

  it('reports values just outside the range, with its limits', () => {
    const issue = { field: 'n', code: 'range', min: 1, max: 5 };
    assert.deepEqual(checkIntegerInRange('n', 0, 1, 5), issue);
    assert.deepEqual(checkIntegerInRange('n', 6, 1, 5), issue);
  });

  for (const value of ['3', 1.5, NaN, Infinity, null, undefined]) {
    it(`reports ${JSON.stringify(value)} (${typeof value}) as the wrong type`, () => {
      assert.equal(checkIntegerInRange('n', value, 1, 5).code, 'type');
    });
  }
});

describe('assertIntegerInRange', () => {
  it('does nothing for a valid value', () => {
    assert.doesNotThrow(() => assertIntegerInRange('n', 3, 1, 5));
  });

  it('throws TypeError for the wrong type and RangeError outside the range', () => {
    assert.throws(() => assertIntegerInRange('n', '3', 1, 5), {
      name: 'TypeError',
      message: 'n must be an integer',
    });
    assert.throws(() => assertIntegerInRange('n', 6, 1, 5), {
      name: 'RangeError',
      message: 'n must be between 1 and 5',
    });
  });
});

describe('issueToError', () => {
  it('names the element when the problem is inside a list', () => {
    const error = issueToError({ field: 'dayStarts', code: 'order', index: 2 });
    assert.equal(error.name, 'RangeError');
    assert.match(error.message, /^dayStarts\[2\]/);
  });

  it('still produces a useful error for a code it does not know', () => {
    assert.match(issueToError({ field: 'x', code: 'new-code' }).message, /^x .*new-code/);
  });
});
