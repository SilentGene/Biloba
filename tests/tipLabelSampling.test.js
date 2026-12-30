import test from "node:test";
import assert from "node:assert/strict";
import { tipLabelSamplingInfo } from "../src/model/settings.js";

test("tip labels are sampled only on large circular and unrooted trees", () => {
  assert.equal(tipLabelSamplingInfo(50000, "rectangular"), null);
  for (const layout of ["radial", "unrooted"]) {
    assert.equal(tipLabelSamplingInfo(5000, layout), null);
    assert.deepEqual(tipLabelSamplingInfo(5001, layout), { leafCount: 5001, every: 53, visibleCount: 95 });
  }
});
