/**
 * Minimal observable store: one frozen state object and a list of listeners.
 *
 * - setState receives a function (state) => nextState. Returning the same object means that
 *   nothing changed, and nobody is notified.
 * - Listeners run synchronously, in subscription order, with (state, previousState). As states are
 *   never modified, comparing references is enough to know what changed.
 */
export function createStore(initialState) {
  let state = Object.freeze({ ...initialState });
  const listeners = new Set();

  return {
    getState: () => state,

    setState(updater) {
      const next = updater(state);
      if (Object.is(next, state)) return;
      const previous = state;
      state = Object.freeze(next);
      // Iterate over a copy: a listener may unsubscribe itself while it is being notified.
      for (const listener of [...listeners]) listener(next, previous);
    },

    /** @returns {() => void} function that cancels the subscription */
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
