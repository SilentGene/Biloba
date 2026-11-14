import test from "node:test";
import assert from "node:assert/strict";
import { createValueStore } from "../src/state/valueStore.js";

test("a value store notifies subscribers only when the value changes", () => {
  const store = createValueStore(1);
  let calls = 0;
  const unsubscribe = store.subscribe(() => {
    calls += 1;
  });
  store.set(1);
  assert.equal(calls, 0);
  store.set(1.5);
  assert.equal(store.get(), 1.5);
  assert.equal(calls, 1);
  unsubscribe();
  store.set(2);
  assert.equal(calls, 1);
  assert.equal(store.get(), 2);
});
