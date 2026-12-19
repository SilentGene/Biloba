import test from "node:test";
import assert from "node:assert/strict";
import { clampPanelWidth, panelResizeConfigs } from "../src/ui/usePanelResize.js";

const { inspector, sidebar } = panelResizeConfigs;

test("a side panel stays between its limits and leaves the canvas its room", () => {
  // 1400 px app, 286 px sidebar: the canvas keeps 420 px, so the right panel may take 694 px.
  assert.equal(clampPanelWidth(inspector, 400, 1400, 286), 400);
  assert.equal(clampPanelWidth(inspector, 900, 1400, 286), 694);
  assert.equal(clampPanelWidth(inspector, 100, 1400, 286), inspector.minWidth);
  assert.equal(clampPanelWidth(inspector, 2000, 4000, 286), inspector.maxWidth);
  // A window too small for both keeps the minimum width.
  assert.equal(clampPanelWidth(inspector, 500, 900, 286), inspector.minWidth);
  // The left sidebar, next to a 348 px right panel.
  assert.equal(clampPanelWidth(sidebar, 300, 1400, 348), 300);
  assert.equal(clampPanelWidth(sidebar, 900, 1400, 348), sidebar.maxWidth);
  assert.equal(clampPanelWidth(sidebar, 900, 1100, 348), 332);
  assert.equal(clampPanelWidth(sidebar, 50, 1400, 348), sidebar.minWidth);
});
