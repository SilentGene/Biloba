import assert from "node:assert/strict";
import test from "node:test";
import { buildReplacePattern, matchingReplaceTargets, nextReplaceTarget, replaceLabelText } from "../src/model/labelReplace.js";

const tips = (labels) => labels.map((label, index) => ({ id: `n-${index}`, label }));

// The labels after Replace All (or one Replace of each), as useReplaceLabels and the automation
// layer work them out: the matching tips get the new text, the others stay.
function replaced(labels, draft, all = true) {
  const { pattern } = buildReplacePattern(draft, all);
  const targets = new Set(matchingReplaceTargets(tips(labels), pattern, draft.replacement).map(({ id }) => id));
  return tips(labels).map(({ id, label }) => (targets.has(id) ? replaceLabelText(label, pattern, draft.replacement) : label));
}

const thermo = { find: "Thermo", replacement: "Heat", regex: false };

test("Replace All changes every occurrence in every matching label", () => {
  assert.deepEqual(replaced(["Thermus_Thermo", "Thermococcus", "Other"], thermo), ["Thermus_Heat", "Heatcoccus", "Other"]);
  assert.deepEqual(replaced(["Thermo_Thermo_Thermo", "Thermo_Thermo"], thermo), ["Heat_Heat_Heat", "Heat_Heat"]);
});

test("only labels the replacement changes are targets", () => {
  const { pattern } = buildReplacePattern(thermo, true);
  assert.deepEqual(matchingReplaceTargets(tips(["Thermo", "Other"]), pattern, "Heat").map(({ id }) => id), ["n-0"]);
  assert.deepEqual(matchingReplaceTargets(tips(["Thermo", "Other"]), pattern, "Thermo"), []);
});

test("replacement can intentionally clear the entire visible label", () => {
  assert.deepEqual(replaced(["Thermo"], { ...thermo, replacement: "" }), [""]);
});

test("regex replacement supports capture groups in all occurrences", () => {
  assert.deepEqual(replaced(["Thermo_A", "Other"], { find: "^Thermo_(.*)$", replacement: "$1", regex: true }), ["A", "Other"]);
  assert.deepEqual(replaced(["Thermo_A Thermo_B"], { find: "Thermo_([A-Z])", replacement: "Heat_$1", regex: true }), ["Heat_A Heat_B"]);
});

test("regex punctuation is literal in plain text mode", () => {
  assert.deepEqual(replaced(["A.B A.B AxB"], { find: "A.B", replacement: "X", regex: false }), ["X X AxB"]);
});

test("single Replace changes only the first occurrence", () => {
  assert.deepEqual(replaced(["Thermo_Thermo"], thermo, false), ["Heat_Thermo"]);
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
