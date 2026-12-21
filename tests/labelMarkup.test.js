import test from "node:test";
import assert from "node:assert/strict";
import { hasLabelMarkup, labelRuns, plainLabelText } from "../src/model/labelMarkup.js";

test("label without markup is one plain run", () => {
  assert.deepEqual(labelRuns("Strain X"), [{ text: "Strain X", italic: false }]);
  assert.deepEqual(labelRuns(""), [{ text: "", italic: false }]);
  assert.equal(hasLabelMarkup("Strain X"), false);
});

test("text between <i> and </i> is an italic run", () => {
  assert.deepEqual(labelRuns("CdhD <i>Methanosarcina</i> (Q8PRQ5.1)"), [
    { text: "CdhD ", italic: false },
    { text: "Methanosarcina", italic: true },
    { text: " (Q8PRQ5.1)", italic: false }
  ]);
  assert.deepEqual(labelRuns("<I>Escherichia coli</I>"), [{ text: "Escherichia coli", italic: true }]);
  assert.deepEqual(labelRuns("<i>A</i><i>B</i> c"), [
    { text: "A", italic: true },
    { text: "B", italic: true },
    { text: " c", italic: false }
  ]);
  assert.equal(hasLabelMarkup("a <i>b</i>"), true);
});

test("plain text drops the tags; unpaired tags stay as written", () => {
  assert.equal(plainLabelText("CdhD <i>Methanosarcina</i> (Q8PRQ5.1)"), "CdhD Methanosarcina (Q8PRQ5.1)");
  assert.equal(plainLabelText("a <i>b"), "a <i>b");
  assert.equal(plainLabelText("a </i>b"), "a </i>b");
  assert.equal(plainLabelText("x<i></i>y"), "xy");
});
