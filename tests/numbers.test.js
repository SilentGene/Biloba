import assert from "node:assert/strict";
import test from "node:test";
import { arrayMax, arrayMin } from "../src/utils/numbers.js";

test("arrayMin and arrayMax match Math.min and Math.max", () => {
  for (const values of [[3, 1, 2], [-1, -5], [0], [], [1, NaN, 2], ["4", 2], [Infinity, 1]]) {
    assert.ok(Object.is(arrayMin(values), Math.min(...values)), `min of ${values}`);
    assert.ok(Object.is(arrayMax(values), Math.max(...values)), `max of ${values}`);
  }
});

test("arrayMin and arrayMax work for more values than a spread can pass", () => {
  const values = Array.from({ length: 500000 }, (_, index) => index - 1000);
  assert.throws(() => Math.max(...values), RangeError);
  assert.equal(arrayMin(values), -1000);
  assert.equal(arrayMax(values), 498999);
});
