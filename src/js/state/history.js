import { createBoundedStack } from './bounded-stack.js';

/**
 * Undo and redo with two stacks: the past and the future.
 *
 * It stores complete snapshots. As the state is immutable, a snapshot is only a reference: O(1)
 * in time, and each step of the past only costs the availability that changed (672 bytes at most).
 */
export function createHistory({ limit = 100 } = {}) {
  const past = createBoundedStack(limit);
  const future = createBoundedStack(limit);

  const move = (from, to, current) => {
    if (from.size === 0) return null;
    to.push(current);
    return from.pop();
  };

  return {
    /** Remembers how things were before a change. What had been undone can no longer be redone. */
    record(snapshot) {
      past.push(snapshot);
      future.clear();
    },

    /** @returns the previous snapshot, or null if there is none */
    undo: (current) => move(past, future, current),

    /** @returns the next snapshot, or null if there is none */
    redo: (current) => move(future, past, current),

    clear() {
      past.clear();
      future.clear();
    },

    get canUndo() {
      return past.size > 0;
    },
    get canRedo() {
      return future.size > 0;
    },
  };
}
