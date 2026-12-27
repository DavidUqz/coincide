import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { IDLE, dragTransition } from '../../src/js/ui/drag-machine.js';

const A = { day: 0, position: 2 };
const B = { day: 0, position: 5 };
const C = { day: 2, position: 1 };

/** Runs a sequence of inputs and returns the final state and all the effects. */
function run(...inputs) {
  let state = IDLE;
  const effects = [];
  for (const input of inputs) {
    const result = dragTransition(state, { pointerId: 1, ...input });
    state = result.state;
    effects.push(...result.effects);
  }
  return { state, effects };
}

const mouseDown = (cell, cellValue = 0) => ({ type: 'down', cell, cellValue, paints: true });
const fingerDown = (cell, cellValue = 0) => ({ type: 'down', cell, cellValue, paints: false });
const move = (cell) => ({ type: 'move', cell });
const up = { type: 'up' };
const cancel = { type: 'cancel' };
const preview = (from, to, value = 1) => ({ type: 'preview', from, to, value });

describe('dragging with a mouse', () => {
  it('marks from the first cell to the last one, in a single step', () => {
    const { state, effects } = run(mouseDown(A), move(B), move(C), up);
    assert.equal(state, IDLE);
    assert.deepEqual(effects, [preview(A, A), preview(A, B), preview(A, C), { type: 'commit' }]);
  });

  it('clears when it starts over a marked cell', () => {
    assert.deepEqual(run(mouseDown(A, 1), move(B)).effects, [preview(A, A, 0), preview(A, B, 0)]);
  });

  it('does nothing while the pointer stays in the same cell or leaves the calendar', () => {
    assert.deepEqual(run(mouseDown(A), move(A), move(null)).effects, [preview(A, A)]);
  });

  it('does not start outside the calendar', () => {
    assert.deepEqual(run(mouseDown(null), move(A), up), { state: IDLE, effects: [] });
  });

  it('goes back to the beginning when it is cancelled', () => {
    const { state, effects } = run(mouseDown(A), move(B), cancel);
    assert.equal(state, IDLE);
    assert.deepEqual(effects.at(-1), { type: 'revert' });
  });
});

describe('touching without the painting mode', () => {
  it('waits until the finger is lifted to mark the cell', () => {
    assert.deepEqual(run(fingerDown(A)).effects, []);
    assert.deepEqual(run(fingerDown(A), up).effects, [preview(A, A), { type: 'commit' }]);
  });

  it('marks nothing when the browser decides that it was a scroll', () => {
    const { effects } = run(fingerDown(A), move(B), cancel);
    assert.deepEqual(effects, [{ type: 'revert' }]);
  });
});

describe('strange sequences', () => {
  it('ignore a second finger', () => {
    const { state, effects } = run(
      mouseDown(A),
      { ...mouseDown(C), pointerId: 2 },
      { ...move(B), pointerId: 2 },
      { ...up, pointerId: 2 },
    );
    assert.equal(state.phase, 'pressing');
    assert.deepEqual(state.start, A);
    assert.deepEqual(effects, [preview(A, A)]);
  });

  it('ignore events without a gesture, and unknown events', () => {
    assert.deepEqual(run(move(A), up, cancel), { state: IDLE, effects: [] });
    assert.equal(run(mouseDown(A), { type: 'wheel' }).state.phase, 'pressing');
  });
});
