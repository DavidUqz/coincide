/**
 * The storage of the browser in memory. With `capacity` it fails like a real one when there is no
 * more room: capacity is the number of characters of all the values together.
 */
export function createMemoryStorage({ capacity = Infinity } = {}) {
  const items = new Map();
  return {
    items,
    getItem: (key) => items.get(key) ?? null,
    setItem(key, value) {
      const others = [...items].filter(([other]) => other !== key);
      const used = others.reduce((total, [, text]) => total + text.length, 0);
      if (used + value.length > capacity) {
        throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
      }
      items.set(key, value);
    },
    removeItem: (key) => void items.delete(key),
    keys: () => [...items.keys()],
  };
}

/** What happens when the person does not allow the page to store anything. */
export function createForbiddenStorage() {
  const forbidden = () => {
    throw new DOMException('The operation is insecure.', 'SecurityError');
  };
  return { getItem: forbidden, setItem: forbidden, removeItem: forbidden, keys: forbidden };
}
