import test from "node:test";
import assert from "node:assert/strict";
import { clampInspectorWidth, inspectorMinWidth } from "../src/ui/inspector/useInspectorResize.js";

test("the panel width stays between its minimum and what leaves the canvas its room", () => {
  // 1400 px app, 286 px sidebar: the canvas keeps 420 px, so the panel may take 694 px.
  assert.equal(clampInspectorWidth(400, 1400, 286), 400);
  assert.equal(clampInspectorWidth(900, 1400, 286), 694);
  assert.equal(clampInspectorWidth(100, 1400, 286), inspectorMinWidth);
  // Never wider than 760 px, however wide the window.
  assert.equal(clampInspectorWidth(2000, 4000, 286), 760);
  // A window too small for both keeps the minimum width.
  assert.equal(clampInspectorWidth(500, 900, 286), inspectorMinWidth);
});
