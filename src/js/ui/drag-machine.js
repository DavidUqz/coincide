/**
 * The drag gesture as a state machine: a pure function that receives a state and an input, and
 * returns the next state and the effects to run. It knows nothing about the DOM, so every sequence
 * of events, however strange, can be tested in Node.
 *
 * @typedef {{ day: number, position: number }} Cell
 *
 * @typedef {{ phase: 'idle' } | {
 *   phase: 'pressing',
 *   pointerId: number | string,
 *   start: Cell,
 *   current: Cell,
 *   value: 0 | 1,        what is being written, the opposite of the first cell
 *   painting: boolean,   false for a finger that may still want to scroll
 * }} DragState
 *
 * @typedef {{ type: 'preview', from: Cell, to: Cell, value: 0 | 1 }
 *   | { type: 'commit' }
 *   | { type: 'revert' }} Effect
 */

export const IDLE = Object.freeze({ phase: 'idle' });

/**
 * | Phase    | Input  | Condition                        | Next     | Effects                      |
 * | -------- | ------ | -------------------------------- | -------- | ---------------------------- |
 * | idle     | down   | over a cell                      | pressing | preview, if it is painting   |
 * | pressing | move   | painting, over a different cell  | pressing | preview from start to there  |
 * | pressing | up     | painting                         | idle     | commit                       |
 * | pressing | up     | not painting: it was a tap       | idle     | preview of the cell, commit  |
 * | pressing | cancel |                                  | idle     | revert                       |
 *
 * Any other combination changes nothing. That includes a second finger while the first is down.
 *
 * @param {DragState} state
 * @param {{ type: 'down' | 'move' | 'up' | 'cancel', pointerId: number | string, cell?: Cell | null,
 *   cellValue?: 0 | 1, paints?: boolean }} input
 * @returns {{ state: DragState, effects: Effect[] }}
 */
export function dragTransition(state, input) {
  const { type, pointerId, cell } = input;
  const unchanged = { state, effects: [] };

  if (state.phase === 'idle') {
    if (type !== 'down' || !cell) return unchanged;
    const value = 1 - input.cellValue;
    return {
      state: {
        phase: 'pressing',
        pointerId,
        start: cell,
        current: cell,
        value,
        painting: input.paints,
      },
      effects: input.paints ? [{ type: 'preview', from: cell, to: cell, value }] : [],
    };
  }

  if (pointerId !== state.pointerId) return unchanged;
  const { start, current, value, painting } = state;

  switch (type) {
    case 'move':
      if (!painting || !cell || sameCell(cell, current)) return unchanged;
      return {
        state: { ...state, current: cell },
        effects: [{ type: 'preview', from: start, to: cell, value }],
      };
    case 'up':
      return {
        state: IDLE,
        effects: painting
          ? [{ type: 'commit' }]
          : [{ type: 'preview', from: start, to: start, value }, { type: 'commit' }],
      };
    case 'cancel':
      return { state: IDLE, effects: [{ type: 'revert' }] };
    default:
      return unchanged;
  }
}

function sameCell(a, b) {
  return a.day === b.day && a.position === b.position;
}
