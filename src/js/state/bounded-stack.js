import { assertIntegerInRange } from '../core/validate.js';

/**
 * Stack with a fixed capacity: when it is full, a new item takes the place of the OLDEST one.
 *
 * It is a ring buffer, so push and pop are O(1) even when it is full. With a plain array, dropping
 * the oldest item means shift(), which moves all the others.
 */
export function createBoundedStack(capacity) {
  assertIntegerInRange('capacity', capacity, 1, Number.MAX_SAFE_INTEGER);
  const items = new Array(capacity);
  let top = capacity - 1; // the first push will use position 0
  let size = 0;

  return {
    push(item) {
      top = (top + 1) % capacity;
      items[top] = item;
      size = Math.min(size + 1, capacity);
    },

    /** @returns {unknown} the newest item, or undefined when the stack is empty */
    pop() {
      if (size === 0) return undefined;
      const item = items[top];
      items[top] = undefined; // otherwise the buffer would keep the item alive in memory
      top = (top - 1 + capacity) % capacity; // in JavaScript, -1 % n is -1
      size--;
      return item;
    },

    clear() {
      items.fill(undefined);
      size = 0;
    },

    get size() {
      return size;
    },
  };
}
