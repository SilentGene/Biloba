import assert from "node:assert/strict";
import test from "node:test";
import { currentSectionKey, easeOutCubic, scrollDuration, targetScrollTop, trailingSpace } from "../src/ui/inspector/scrollMath.js";

test("duration grows with distance from 220 ms and never exceeds 450 ms", () => {
  assert.equal(scrollDuration(0), 220);
  assert.equal(scrollDuration(400), 280);
  assert.equal(scrollDuration(-400), 280);
  assert.equal(scrollDuration(5000), 450);
});

test("easing starts fast, ends exactly at the target, and stays in range", () => {
  assert.equal(easeOutCubic(0), 0);
  assert.equal(easeOutCubic(1), 1);
  assert.ok(easeOutCubic(0.25) > 0.5);
  assert.equal(easeOutCubic(-1), 0);
  assert.equal(easeOutCubic(2), 1);
});

test("target position leaves a small gap and stays within the scroll range", () => {
  assert.equal(targetScrollTop(500, 6, 2000), 494);
  assert.equal(targetScrollTop(3, 6, 2000), 0);
  assert.equal(targetScrollTop(2500, 6, 2000), 2000);
});

test("the current section is the last one whose header reached the top", () => {
  const sections = [{ key: "layout", top: 0 }, { key: "leaf", top: 200 }, { key: "branch", top: 380 }];
  assert.equal(currentSectionKey(sections, 0), "layout");
  assert.equal(currentSectionKey(sections, 150), "layout");
  assert.equal(currentSectionKey(sections, 195), "leaf");
  assert.equal(currentSectionKey(sections, 1000), "branch");
  assert.equal(currentSectionKey([], 0), null);
});

test("trailing space lets the last section reach the top", () => {
  assert.equal(trailingSpace(700, 250, 6), 444);
  assert.equal(trailingSpace(200, 250, 6), 0);
});
