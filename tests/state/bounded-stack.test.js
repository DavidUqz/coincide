import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createBoundedStack } from '../../src/js/state/bounded-stack.js';

function stackWith(capacity, items) {
  const stack = createBoundedStack(capacity);
  for (const item of items) stack.push(item);
  return stack;
}
const drain = (stack) => Array.from({ length: stack.size }, () => stack.pop());

describe('createBoundedStack', () => {
  it('returns the last item first', () => {
    assert.deepEqual(drain(stackWith(5, ['a', 'b', 'c'])), ['c', 'b', 'a']);
  });

  it('returns undefined when it is empty', () => {
    const stack = createBoundedStack(2);
    assert.equal(stack.pop(), undefined);
    assert.equal(stack.size, 0);
  });

  it('forgets the oldest item when it is full', () => {
    const stack = stackWith(3, ['a', 'b', 'c', 'd']);
    assert.equal(stack.size, 3);
    assert.deepEqual(drain(stack), ['d', 'c', 'b']);
  });

  it('keeps the order after going around the buffer several times', () => {
    assert.deepEqual(drain(stackWith(3, [1, 2, 3, 4, 5, 6, 7, 8])), [8, 7, 6]);
  });

  it('works when pushes and pops are mixed at the edge of the buffer', () => {
    const stack = stackWith(3, [1, 2, 3, 4]); // 4 is at position 0
    assert.equal(stack.pop(), 4);
    assert.equal(stack.pop(), 3); // position 2: here a negative index would fail
    stack.push(5);
    assert.deepEqual(drain(stack), [5, 2]);
  });

  it('can be emptied', () => {
    const stack = stackWith(3, [1, 2]);
    stack.clear();
    assert.equal(stack.pop(), undefined);
    stack.push(9);
    assert.deepEqual(drain(stack), [9]);
  });

  it('needs room for at least one item', () => {
    assert.throws(() => createBoundedStack(0), RangeError);
    assert.throws(() => createBoundedStack(1.5), TypeError);
  });
});
