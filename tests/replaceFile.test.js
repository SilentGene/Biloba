import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { replaceFile } from "../mcp/replaceFile.js";

test("a file is replaced whole, and a failed write keeps the previous one", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "biloba-replace-"));
  try {
    const target = path.join(dir, "tree.nwk");
    await replaceFile(target, "(a,b);");
    await replaceFile(target, "(a,c);");
    assert.equal(await fs.readFile(target, "utf8"), "(a,c);");
    // Data that cannot be written fails after the temporary file was made.
    await assert.rejects(replaceFile(target, /** @type {any} */ (42)));
    assert.equal(await fs.readFile(target, "utf8"), "(a,c);");
    assert.deepEqual(await fs.readdir(dir), ["tree.nwk"]);
  } finally {
    await fs.rm(dir, { recursive: true });
  }
});
