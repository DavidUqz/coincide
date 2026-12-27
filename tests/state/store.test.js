import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../../src/js/state/store.js';

const increment = (state) => ({ ...state, count: state.count + 1 });

describe('createStore', () => {
  it('starts with the initial state, frozen', () => {
    const store = createStore({ count: 0 });
    assert.deepEqual(store.getState(), { count: 0 });
    assert.ok(Object.isFrozen(store.getState()));
  });

  it('notifies with the new and the previous state', () => {
    const store = createStore({ count: 0 });
    const calls = [];
    store.subscribe((state, previous) => calls.push([state.count, previous.count]));
    store.setState(increment);
    store.setState(increment);
    assert.deepEqual(calls, [
      [1, 0],
      [2, 1],
    ]);
    assert.ok(Object.isFrozen(store.getState()));
  });

  it('does not notify when the updater returns the same state', () => {
    const store = createStore({ count: 0 });
    store.subscribe(() => assert.fail('nothing changed'));
    store.setState((state) => state);
  });

  it('notifies in subscription order', () => {
    const store = createStore({ count: 0 });
    const order = [];
    store.subscribe(() => order.push('first'));
    store.subscribe(() => order.push('second'));
    store.setState(increment);
    assert.deepEqual(order, ['first', 'second']);
  });

  it('stops notifying a cancelled listener', () => {
    const store = createStore({ count: 0 });
    const cancel = store.subscribe(() => assert.fail('it was cancelled'));
    cancel();
    store.setState(increment);
  });

  it('still notifies everybody when a listener cancels itself', () => {
    const store = createStore({ count: 0 });
    const notified = [];
    const cancel = store.subscribe(() => {
      notified.push('once');
      cancel();
    });
    store.subscribe(() => notified.push('always'));
    store.setState(increment);
    store.setState(increment);
    assert.deepEqual(notified, ['once', 'always', 'always']);
  });
});
