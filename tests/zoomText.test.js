import assert from "node:assert/strict";
import test from "node:test";
import { parseZoomText, zoomText } from "../src/utils/zoomText.js";

test("a typed zoom percentage is read with or without the percent sign", () => {
  assert.equal(parseZoomText("150"), 1.5);
  assert.equal(parseZoomText(" 150 % "), 1.5);
  assert.equal(parseZoomText("87.5%"), 0.875);
  assert.equal(parseZoomText("１５０％"), 1.5);
});

test("text that is not a positive percentage is refused", () => {
  for (const text of ["", "%", "abc", "0", "-50", "1e3", "12px"]) assert.equal(parseZoomText(text), null, text);
});

test("the zoom is shown in whole percents, small ones with two digits", () => {
  assert.deepEqual([1.5, 0.684, 0.12, 0.0946, 0.00272].map(zoomText), ["150%", "68%", "12%", "9.5%", "0.27%"]);
});
