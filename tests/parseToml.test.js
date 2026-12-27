import test from "node:test";
import assert from "node:assert/strict";
import { parseToml } from "../src/utils/parseToml.js";

test("TOML tables are ordinary objects, so a table in place of a value does not throw", () => {
  const { a, list } = parseToml('a = { b = { c = 1 } }\nlist = [{ d = 2 }]\n"__proto__" = { e = 3 }');
  assert.equal(`${a} ${a.b} ${list[0]}`, "[object Object] [object Object] [object Object]");
  assert.deepEqual([a, list], [{ b: { c: 1 } }, [{ d: 2 }]]);
  assert.equal({}.e, undefined);
  assert.throws(() => parseToml("a = "), /Invalid TOML/);
});
