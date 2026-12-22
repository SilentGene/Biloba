import assert from "node:assert/strict";
import test from "node:test";
import { crc32 } from "node:zlib";
import { withDpi } from "../src/render/imageDpi.js";
import { rasterSize } from "../src/render/raster.js";

const bytesOf = (dataUrl) => Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");

test("exported images are 3000 px wide and keep the drawing's proportions", () => {
  assert.deepEqual(rasterSize({ width: 860, height: 690 }), { width: 3000, height: 2407 });
  assert.deepEqual(rasterSize({ width: 6000, height: 3000 }), { width: 3000, height: 1500 });
  assert.deepEqual(rasterSize({ width: 1000, height: 500 }, 1200), { width: 1200, height: 600 });
});

test("very long drawings get the largest image that can be made", () => {
  for (const size of [{ width: 900, height: 180000 }, { width: 900, height: 40000 }, { width: 900, height: 27000 }]) {
    const { width, height } = rasterSize(size);
    assert.ok(width < 3000 && height <= 65500 && width * height <= 16384 ** 2);
    assert.ok(Math.abs(height / width / (size.height / size.width) - 1) < 0.01);
  }
});

test("PNG images say 300 dpi in a pHYs chunk after the header", () => {
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");
  const result = bytesOf(withDpi(`data:image/png;base64,${png.toString("base64")}`));
  assert.deepEqual(result.subarray(0, 33), png.subarray(0, 33));
  assert.equal(result.readUInt32BE(33), 9);
  assert.equal(result.toString("latin1", 37, 41), "pHYs");
  assert.deepEqual([result.readUInt32BE(41), result.readUInt32BE(45), result[49]], [11811, 11811, 1]);
  assert.equal(result.readUInt32BE(50), crc32(result.subarray(37, 50)));
  assert.deepEqual(result.subarray(54), png.subarray(33));
});

test("JPG images say 300 dpi in the JFIF header", () => {
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xd9]);
  const result = bytesOf(withDpi(`data:image/jpeg;base64,${jpg.toString("base64")}`));
  assert.deepEqual([result[13], result.readUInt16BE(14), result.readUInt16BE(16)], [1, 300, 300]);
  assert.deepEqual(result.subarray(18), jpg.subarray(18));
  assert.equal(result.length, jpg.length);
});
