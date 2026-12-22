import assert from "node:assert/strict";
import test from "node:test";
import { projectToToml, readProjectToml } from "../src/io/projectFile.js";
import { createDefaultSettings } from "../src/model/settings.js";
import { createPointMapping } from "../src/ui/canvas/hooks/usePointMapping.js";

function rootBranch(changes = {}, options = {}) {
  const { rectangularAncestorBranch } = createPointMapping({
    cx: 430, cy: 345, isRectangular: true, isRooted: true, leafGap: 18, leaves: [],
    positions: new Map([["n-2", { leafIndex: 0.5 }]]), rectLeft: 62, rectTop: 66, rectWidth: 430,
    tree: { id: "n-2" }, settings: { ...createDefaultSettings(), ...changes }, ...options
  });
  return rectangularAncestorBranch();
}

test("the line before the root is drawn for rooted trees unless switched off", () => {
  const { start, end } = rootBranch();
  assert.ok(start[0] < end[0]);
  assert.equal(end[0], 62);
  assert.equal(rootBranch({ showRootBranch: false }), null);
  assert.equal(rootBranch({}, { isRooted: false }), null);
});

test("a project keeps the root branch switched off", () => {
  const read = readProjectToml("[trees]\nt = '[&R] (A,B);'\n\n[view]\nshow_root_branch = false\n");
  assert.equal(read.settings.showRootBranch, false);
  const written = projectToToml(read);
  assert.match(written, /^show_root_branch = false$/m);
  assert.equal(readProjectToml(written).settings.showRootBranch, false);
});
