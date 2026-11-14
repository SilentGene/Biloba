// A single value that a few components read, kept outside React state so that changing it only
// re-renders the components that subscribe (with useSyncExternalStore), not the whole app.
/**
 * @template T
 * @param {T} initial
 */
export function createValueStore(initial) {
  let value = initial;
  const listeners = new Set();
  return {
    get: () => value,
    /** @param {T} next */
    set(next) {
      if (Object.is(next, value)) return;
      value = next;
      listeners.forEach((listener) => listener());
    },
    /** @param {() => void} listener */
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
}
