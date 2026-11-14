import assert from "node:assert/strict";
import test from "node:test";
import {
  applyTipLabelReplacements,
  buildReplacePattern,
  matchingReplaceTargets,
  nextReplaceTarget
} from "../src/model/labelReplace.js";
import { labelTextFromStyle, mergeDefinedStyleEntries } from "../src/model/styles.js";

const tips = (labels) => labels.map((label, index) => ({ id: `n-${index}`, label }));

// Mirrors App's Replace All / Replace buttons on top of the label-replace module.
function replaceAll(labels, draft, labelStyles = []) {
  const { pattern } = buildReplacePattern(draft, true);
  const targets = matchingReplaceTargets(tips(labels), pattern, draft.replacement);
  return { count: targets.length, labelStyles: applyTipLabelReplacements(labelStyles, targets, pattern, draft.replacement) };
}

function replaceNext(labels, draft, labelStyles = [], cursorId = null) {
  const { pattern } = buildReplacePattern(draft, false);
  const target = nextReplaceTarget(matchingReplaceTargets(tips(labels), pattern, draft.replacement), cursorId);
  return { target, labelStyles: applyTipLabelReplacements(labelStyles, [target], pattern, draft.replacement) };
}

// What the renderer shows for tip `index`.
function visibleLabel(labels, labelStyles, index) {
  const style = mergeDefinedStyleEntries(labelStyles.filter((item) => item.nodeId === `n-${index}`));
  return labelTextFromStyle(style, labels[index]);
}

const thermo = { find: "Thermo", replacement: "Heat", regex: false };

test("Replace All changes both Thermo labels used by the renderer", () => {
  const labels = ["Thermus_Thermo", "Thermococcus", "Other"];
  const { count, labelStyles } = replaceAll(labels, thermo);
  assert.equal(count, 2);
  assert.equal(visibleLabel(labels, labelStyles, 0), "Thermus_Heat");
  assert.equal(visibleLabel(labels, labelStyles, 1), "Heatcoccus");
  assert.equal(visibleLabel(labels, labelStyles, 2), "Other");
});

test("Replace enables text overrides while retaining existing label styling", () => {
  const labels = ["Thermo_A", "Thermo_B"];
  const { labelStyles } = replaceNext(labels, thermo, [{
    nodeId: "n-0", scope: "node", kind: "tip", hasTextOverride: false,
    color: "#123456", bold: true, size: 18
  }]);
  assert.equal(visibleLabel(labels, labelStyles, 0), "Heat_A");
  assert.equal(visibleLabel(labels, labelStyles, 1), "Thermo_B");
  const style = labelStyles[0];
  assert.equal(style.color, "#123456");
  assert.equal(style.bold, true);
  assert.equal(style.size, 18);
});

test("replacement can intentionally clear the entire visible label", () => {
  const labels = ["Thermo"];
  const { labelStyles } = replaceAll(labels, { ...thermo, replacement: "" });
  assert.equal(visibleLabel(labels, labelStyles, 0), "");
  assert.equal(labelStyles[0].hasTextOverride, true);
});

test("regex replacement supports capture groups and leaves nonmatches untouched", () => {
  const labels = ["Thermo_A", "Other"];
  const { count, labelStyles } = replaceAll(labels, { find: "^Thermo_(.*)$", replacement: "$1", regex: true });
  assert.equal(visibleLabel(labels, labelStyles, 0), "A");
  assert.equal(visibleLabel(labels, labelStyles, 1), "Other");
  assert.equal(count, 1);
});

test("Replace All replaces every occurrence in every matching label", () => {
  const labels = ["Thermo_Thermo_Thermo", "Thermo_Thermo", "Other"];
  const { count, labelStyles } = replaceAll(labels, thermo);
  assert.equal(visibleLabel(labels, labelStyles, 0), "Heat_Heat_Heat");
  assert.equal(visibleLabel(labels, labelStyles, 1), "Heat_Heat");
  assert.equal(visibleLabel(labels, labelStyles, 2), "Other");
  assert.equal(count, 2);
});

test("Replace All applies regex capture groups to all occurrences across labels", () => {
  const labels = ["Thermo_A Thermo_B", "Thermo_C Thermo_D"];
  const { labelStyles } = replaceAll(labels, { find: "Thermo_([A-Z])", replacement: "Heat_$1", regex: true });
  assert.equal(visibleLabel(labels, labelStyles, 0), "Heat_A Heat_B");
  assert.equal(visibleLabel(labels, labelStyles, 1), "Heat_C Heat_D");
});

test("Replace All treats regex punctuation literally in plain text mode", () => {
  const labels = ["A.B A.B AxB"];
  const { labelStyles } = replaceAll(labels, { find: "A.B", replacement: "X", regex: false });
  assert.equal(visibleLabel(labels, labelStyles, 0), "X X AxB");
});

test("single Replace still replaces only the first occurrence of one label", () => {
  const labels = ["Thermo_Thermo", "Thermo_Thermo"];
  const { labelStyles } = replaceNext(labels, thermo);
  assert.equal(visibleLabel(labels, labelStyles, 0), "Heat_Thermo");
  assert.equal(visibleLabel(labels, labelStyles, 1), "Thermo_Thermo");
});

test("repeated Replace moves to the next match and wraps around", () => {
  const targets = tips(["a", "b", "c"]);
  assert.equal(nextReplaceTarget(targets, null).id, "n-0");
  assert.equal(nextReplaceTarget(targets, "n-0").id, "n-1");
  assert.equal(nextReplaceTarget(targets, "n-2").id, "n-0");
  assert.equal(nextReplaceTarget([], "n-0"), null);
});

test("empty or invalid find text gives a message instead of a pattern", () => {
  assert.equal(buildReplacePattern({ find: "", regex: false }).error, "Enter a label value to replace");
  assert.match(buildReplacePattern({ find: "(", regex: true }).error, /^Invalid regular expression/);
});
