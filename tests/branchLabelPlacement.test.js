import assert from "node:assert/strict";
import test from "node:test";
// A plain function despite its name (no React hooks inside), so it can be called directly.
import { useBranchLabelPlacement as branchLabelPlacement } from "../src/ui/canvas/hooks/useBranchLabelPlacement.js";
import { createDefaultSettings } from "../src/model/settings.js";

function placement(link, offset) {
  const settings = { ...createDefaultSettings(), nodeLabelOffset: offset };
  return branchLabelPlacement({
    cx: 0, cy: 0, explicitNodeStyleForNode: () => null, nodes: [], settings,
    incomingLinkByChildId: new Map([["n-1", { childId: "n-1", ...link }]])
  });
}

const close = (a, b) => a.every((value, index) => Math.abs(value - b[index]) < 1e-9);

test("the vertical offset moves labels on a horizontal branch straight up", () => {
  const branch = { kind: "rect", x1: 0, y1: 50, x2: 100, y2: 50 };
  const still = placement(branch, 0);
  const moved = placement(branch, 12);
  const text = still.branchLabelTextPlacement("n-1");
  const movedText = moved.branchLabelTextPlacement("n-1");
  assert.ok(close(movedText.point, [text.point[0], text.point[1] - 12]));
  assert.equal(movedText.rotation, 0);
  assert.ok(close(moved.branchLabelAnchor("n-1", "inline"), [50, 38]));
  assert.ok(close(placement(branch, -8).branchLabelAnchor("n-1", "inline"), [50, 58]));
});

test("on a slanted branch labels move across it, towards the top of the text", () => {
  // A branch going up and to the right at 45°: the text's top points up-left.
  const branch = { kind: "radial", x1: 0, y1: 100, x2: 100, y2: 0 };
  const still = placement(branch, 0).branchLabelAnchor("n-1", "inline");
  const moved = placement(branch, 10).branchLabelAnchor("n-1", "inline");
  const shift = [moved[0] - still[0], moved[1] - still[1]];
  assert.ok(Math.abs(Math.hypot(...shift) - 10) < 1e-9);
  assert.ok(Math.abs(shift[0] * 100 + shift[1] * -100) < 1e-9, "perpendicular to the branch");
  assert.ok(shift[1] < 0, "upwards on screen");
});

test("no offset leaves labels where they were", () => {
  const branch = { kind: "rect", x1: 0, y1: 50, x2: 100, y2: 50 };
  assert.ok(close(placement(branch, 0).branchLabelAnchor("n-1", "inline"), [50, 50]));
});
