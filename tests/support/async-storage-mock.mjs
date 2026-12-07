/**
 * In-memory stand-in for @react-native-async-storage/async-storage, used by
 * tests (wired up in ts-hooks.mjs). Same promise-based getItem/setItem/
 * removeItem/clear surface the app uses. `__failNext` makes the next call
 * reject so error handling can be exercised.
 */
const store = new Map();
let failNext = false;

function maybeFail() {
  if (failNext) {
    failNext = false;
    throw new Error("AsyncStorage mock: simulated failure");
  }
}

const AsyncStorage = {
  async getItem(key) {
    maybeFail();
    return store.has(key) ? store.get(key) : null;
  },
  async setItem(key, value) {
    maybeFail();
    store.set(key, String(value));
  },
  async removeItem(key) {
    maybeFail();
    store.delete(key);
  },
  async clear() {
    store.clear();
  },
  __failNext() {
    failNext = true;
  },
  __dump() {
    return Object.fromEntries(store);
  },
};

export default AsyncStorage;
