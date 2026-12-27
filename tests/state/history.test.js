import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHistory } from '../../src/js/state/history.js';

describe('createHistory', () => {
  it('goes back and forward', () => {
    const history = createHistory();
    history.record('v1'); // the document changes from v1 to v2
    history.record('v2'); // and from v2 to v3
    assert.equal(history.undo('v3'), 'v2');
    assert.equal(history.undo('v2'), 'v1');
    assert.equal(history.redo('v1'), 'v2');
    assert.equal(history.redo('v2'), 'v3');
  });

  it('returns null when there is nowhere to go', () => {
    const history = createHistory();
    assert.equal(history.undo('v1'), null);
    assert.equal(history.redo('v1'), null);
  });

  it('forgets the future after a new change', () => {
    const history = createHistory();
    history.record('v1');
    history.undo('v2');
    assert.equal(history.canRedo, true);
    history.record('v1');
    assert.equal(history.canRedo, false);
  });

  it('says what can be done at each moment', () => {
    const history = createHistory();
    const flags = () => [history.canUndo, history.canRedo];
    assert.deepEqual(flags(), [false, false]);
    history.record('v1');
    assert.deepEqual(flags(), [true, false]);
    history.undo('v2');
    assert.deepEqual(flags(), [false, true]);
    history.clear();
    assert.deepEqual(flags(), [false, false]);
  });

  it('only remembers the last steps', () => {
    const history = createHistory({ limit: 2 });
    for (const version of ['v1', 'v2', 'v3']) history.record(version);
    assert.equal(history.undo('v4'), 'v3');
    assert.equal(history.undo('v3'), 'v2');
    assert.equal(history.undo('v2'), null);
  });
});
